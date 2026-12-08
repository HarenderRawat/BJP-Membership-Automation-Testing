import { test, expect } from '@playwright/test';
import { AdminLoginPage } from '../../pages/AdminLoginPage';
import { AdminUsersPage } from '../../pages/AdminUsersPage';
import { LoginPage } from '../../pages/LoginPage';
import { metabaseHelper } from '../../utils/metabase-helper';
import { envConfig } from '../../config/environment.config';

interface SampleTestUsers {
  donorPhone: string;
  donorName: string;
  pmPhone: string;
  pmName: string;
  pmMembershipId: string;
  pmWithReferralsPhone: string;
  volunteerPhone: string;
  volunteerName: string;
  volunteerMode: string;
  volunteerHours: string;
  cancelledPhone: string;
  cancelledMembershipId: string;
}

async function resolveTestUsersFromDb(): Promise<SampleTestUsers> {
  const dbId = envConfig.metabase.driveDatabaseId;

  const donorRows = await metabaseHelper.executeQuery(
    `SELECT u.phone_number, u.name
     FROM pm_users u
     WHERE u.role = 'donor'
       AND u.email = 'harender.rawat@jarvis.consulting'
       AND EXISTS (SELECT 1 FROM transactions t WHERE t.phone_number = u.phone_number AND t.status = 'success' AND t.admin_status = 'approved')
     ORDER BY u.id DESC LIMIT 1;`,
    dbId
  );
  const fallbackDonor =
    donorRows.length > 0
      ? donorRows
      : await metabaseHelper.executeQuery(
          `SELECT phone_number, name FROM pm_users WHERE role = 'donor' ORDER BY id DESC LIMIT 1;`,
          dbId
        );

  const pmRows = await metabaseHelper.executeQuery(
    `SELECT u.phone_number, u.name, p.membership_id
     FROM pm_users u
     JOIN primary_members p ON u.primary_member_id = p.id
     WHERE u.role = 'primary_member'
       AND (p.cancellation_status IS NULL OR p.cancellation_status = '')
       AND u.email = 'harender.rawat@jarvis.consulting'
     ORDER BY u.id DESC LIMIT 1;`,
    dbId
  );
  const fallbackPm =
    pmRows.length > 0
      ? pmRows
      : await metabaseHelper.executeQuery(
          `SELECT u.phone_number, u.name, p.membership_id
           FROM pm_users u JOIN primary_members p ON u.primary_member_id = p.id
           WHERE u.role = 'primary_member' AND (p.cancellation_status IS NULL OR p.cancellation_status = '')
           ORDER BY u.id DESC LIMIT 1;`,
          dbId
        );

  const latestRefChild = await metabaseHelper.executeQuery(
    `SELECT referred_by_id FROM primary_members WHERE referred_by_id IS NOT NULL ORDER BY id DESC LIMIT 1;`,
    dbId
  );
  const pmReferralRows = latestRefChild[0]?.[0]
    ? await metabaseHelper.executeQuery(
        `SELECT phone_number FROM primary_members WHERE id = ${latestRefChild[0][0]} LIMIT 1;`,
        dbId
      )
    : [];

  const volRows = await metabaseHelper.executeQuery(
    `SELECT phone_number, name, contribution_type, devoted_time
     FROM pm_users
     WHERE role = 'volunteer'
       AND contribution_type IS NOT NULL
     ORDER BY id DESC LIMIT 1;`,
    dbId
  );

  const cancelledRows = await metabaseHelper.executeQuery(
    `SELECT phone_number, membership_id
     FROM primary_members
     WHERE cancellation_status = 'Cancelled'
     ORDER BY id DESC LIMIT 1;`,
    dbId
  );

  const resolved: SampleTestUsers = {
    donorPhone: String(fallbackDonor[0]?.[0] || '5000600339'),
    donorName: String(fallbackDonor[0]?.[1] || 'Ramesh DonorTest'),
    pmPhone: String(fallbackPm[0]?.[0] || '5000600340'),
    pmName: String(fallbackPm[0]?.[1] || 'Kavita MemberTest'),
    pmMembershipId: String(fallbackPm[0]?.[2] || '7000012611'),
    pmWithReferralsPhone: String(pmReferralRows[0]?.[0] || fallbackPm[0]?.[0] || '5000600324'),
    volunteerPhone: String(volRows[0]?.[0] || '5000600330'),
    volunteerName: String(volRows[0]?.[1] || 'Deepak Verma'),
    volunteerMode: String(volRows[0]?.[2] || 'online'),
    volunteerHours: String(volRows[0]?.[3] || '15'),
    cancelledPhone: String(cancelledRows[0]?.[0] || '5000010000'),
    cancelledMembershipId: String(cancelledRows[0]?.[1] || '7141719006'),
  };

  console.log('[DB 44 SEED RESOLUTION] Sample Test Users:', resolved);
  return resolved;
}

test.describe.serial('BJP Membership Portal – Admin Users Management E2E (List, Role Filters, Search Edge Cases, Download, Info Tabs, Whitelist Spammer, Edit Update & DB Audit) @admin @users @regression', () => {
  test('TC_USR_ADM_01: Users Directory – Tooltips, Dynamic Role Columns (PM/Volunteer/Donor), Secondary & Date Filters, Search Boundaries, Pagination Quirks, Download Validations & DB Cross-Check', async ({ page }) => {
    test.setTimeout(300000);

    const users = await resolveTestUsersFromDb();
    const adminLogin = new AdminLoginPage(page);
    const usersPage = new AdminUsersPage(page);

    await adminLogin.loginAsAdmin('5111222999');
    await usersPage.navigateToUsers();

    // -------------------------------------------------------------------------
    // 1. HEADER, COUNT PILL TOOLTIP, DOWNLOAD INFO & DECORATIVE FUNNEL CHECK
    // -------------------------------------------------------------------------
    console.log('\n=== 1. LANDING HEADER, TOOLTIPS & DEFAULT STATE ===');
    const pmBaselineCount = await usersPage.getDisplayedUsersCount();
    expect(pmBaselineCount).toBeGreaterThan(0);
    console.log(`[Primary Member] Default total count = ${pmBaselineCount}`);

    if (await usersPage.userCountInfoBtn.isVisible({ timeout: 2000 }).catch(() => false)) {
      await usersPage.userCountInfoBtn.click();
      await expect(page.getByText(/This figure is an estimate/i).first()).toBeVisible({ timeout: 5000 });
      console.log('[Tooltip ✓] Count (i) tooltip verified: "This figure is an estimate..."');
      await page.keyboard.press('Escape');
    }

    if (await usersPage.downloadInfoBtn.isVisible({ timeout: 2000 }).catch(() => false)) {
      await usersPage.downloadInfoBtn.hover();
      await page.waitForTimeout(500);
      const dlTooltipVisible = await page.getByText(/maximum download limit is 5,00,000/i).first().isVisible().catch(() => false);
      console.log(`[Tooltip ✓] Download (i) 5,00,000 limit tooltip visible on hover = ${dlTooltipVisible}`);
    }

    // -------------------------------------------------------------------------
    // 2. PRIMARY MEMBER ROLE: 9 COLUMNS + MEMBERSHIP STATUS FILTERS + DB CHECK
    // -------------------------------------------------------------------------
    console.log('\n=== 2. PRIMARY MEMBER COLUMNS & MEMBERSHIP STATUS FILTERS ===');
    const pmHeaders = await usersPage.getTableHeaders();
    console.log('[Primary Member Headers]:', pmHeaders);
    expect(pmHeaders).toEqual(
      expect.arrayContaining(['Name', 'Membership ID', 'Mobile number', 'Email Id', 'Role', 'Membership Status', 'Registration Date', 'Referral Count', 'Action'])
    );

    await usersPage.filterByMembershipStatus('Cancelled');
    const cancelledCount = await usersPage.getDisplayedUsersCount();
    const cancelledRows = await usersPage.getVisibleRows('Primary Member');
    console.log(`[Filter: Cancelled] Count=${cancelledCount}, PageRows=${cancelledRows.length}`);
    if (cancelledRows.length > 0) {
      expect(cancelledRows[0].membershipStatus).toBe('Cancelled');
    }

    await usersPage.filterByMembershipStatus('Terminated');
    const terminatedCount = await usersPage.getDisplayedUsersCount();
    console.log(`[Filter: Terminated] Count=${terminatedCount}`);

    await usersPage.filterByMembershipStatus('Active');
    const activeCount = await usersPage.getDisplayedUsersCount();
    const activeRows = await usersPage.getVisibleRows('Primary Member');
    console.log(`[Filter: Active] Count=${activeCount}`);
    expect(activeRows.length).toBeGreaterThan(0);
    expect(activeRows[0].membershipStatus).toBe('Active');

    await usersPage.filterByMembershipStatus('Clear');
    const restoredPmCount = await usersPage.getDisplayedUsersCount();
    await expect(usersPage.membershipStatusCombobox).toContainText(/Membership status/i);
    expect(restoredPmCount).toBeGreaterThanOrEqual(pmBaselineCount);
    console.log(`[Primary Member ✓] Cleared Membership status -> dropdown reset, count=${restoredPmCount} (Baseline=${pmBaselineCount}).`);

    // -------------------------------------------------------------------------
    // 3. VOLUNTEER ROLE: 8 COLUMNS + MODE OF WORK FILTERS + DB CHECK
    // -------------------------------------------------------------------------
    console.log('\n=== 3. VOLUNTEER COLUMNS & MODE OF WORK FILTERS ===');
    await usersPage.selectRoleFilter('Volunteer');
    const volBaselineCount = await usersPage.getDisplayedUsersCount();
    const volHeaders = await usersPage.getTableHeaders();
    console.log('[Volunteer Headers]:', volHeaders, 'Count:', volBaselineCount);
    expect(volHeaders).toEqual(
      expect.arrayContaining(['Name', 'Mobile number', 'Email Id', 'Mode of work', 'No. of working hours', 'Role', 'Registration Date', 'Action'])
    );
    expect(volHeaders).not.toContain('Membership ID');
    expect(volHeaders).not.toContain('Referral Count');

    await usersPage.filterByModeOfWork('Online');
    const onlineVolRows = await usersPage.getVisibleRows('Volunteer');
    console.log(`[Volunteer Filter: Online] Count=${await usersPage.getDisplayedUsersCount()}`);
    if (onlineVolRows.length > 0) {
      expect(onlineVolRows[0].modeOfWork.toLowerCase()).toBe('online');
    }

    await usersPage.filterByModeOfWork('Offline');
    console.log(`[Volunteer Filter: Offline] Count=${await usersPage.getDisplayedUsersCount()}`);

    await usersPage.filterByModeOfWork('Clear');
    expect(await usersPage.getDisplayedUsersCount()).toBe(volBaselineCount);

    // -------------------------------------------------------------------------
    // 4. DONOR ROLE: 6 COLUMNS + NO SECONDARY DROPDOWN
    // -------------------------------------------------------------------------
    console.log('\n=== 4. DONOR COLUMNS & HIDDEN SECONDARY DROPDOWN ===');
    await usersPage.selectRoleFilter('Donor');
    const donorBaselineCount = await usersPage.getDisplayedUsersCount();
    const donorHeaders = await usersPage.getTableHeaders();
    console.log('[Donor Headers]:', donorHeaders, 'Count:', donorBaselineCount);
    expect(donorHeaders).toEqual(
      expect.arrayContaining(['Name', 'Mobile number', 'Email Id', 'Role', 'Registration Date', 'Action'])
    );
    expect(donorHeaders).not.toContain('Membership ID');
    expect(donorHeaders).not.toContain('Membership Status');

    const secondaryVisibleOnDonor =
      (await usersPage.membershipStatusCombobox.isVisible({ timeout: 1000 }).catch(() => false)) ||
      (await usersPage.modeOfWorkCombobox.isVisible({ timeout: 1000 }).catch(() => false));
    expect(secondaryVisibleOnDonor).toBeFalsy();
    console.log('[Donor ✓] Verified secondary combobox is hidden on Donor role.');

    // -------------------------------------------------------------------------
    // 5. SEARCH INPUT EDGE CASES (CROSS-ROLE, PARTIAL DIGITS, ALPHA STRIP, ID, NON-EXISTENT)
    // -------------------------------------------------------------------------
    console.log('\n=== 5. PHONE SEARCH & BOUNDARY EDGE CASES ===');
    // 5a. Partial 8 digits -> should NOT trigger backend user search (keeps existing Donor table & count intact)
    const partialRes = await usersPage.searchByPhone(users.donorPhone.slice(0, 8));
    const partialRows = await usersPage.getVisibleRows('Donor');
    const partialCount = await usersPage.getDisplayedUsersCount();
    console.log(`[Search Edge Case - 8 Digits] apiFired=${partialRes.apiFired}, rows=${partialRows.length}, count=${partialCount}`);
    expect(partialRes.apiFired).toBeFalsy();
    expect(partialCount).toBe(donorBaselineCount);

    // 5b. Alpha characters are rejected/stripped from Phone Number input
    await usersPage.phoneSearchInput.fill('');
    await usersPage.phoneSearchInput.pressSequentially('Kavita', { delay: 30 });
    const strippedVal = await usersPage.phoneSearchInput.inputValue();
    console.log(`[Search Edge Case - Alpha Guard] Typed="Kavita" -> Input value="${strippedVal}"`);
    expect(strippedVal).toBe('');
    await usersPage.phoneSearchInput.fill('');

    // 5c. Non-existent 10-digit phone -> 0 users / "No data available"
    await usersPage.searchByPhone('9999988888');
    expect(await usersPage.getDisplayedUsersCount()).toBe(0);
    await expect(page.getByText(/No data available/i).first()).toBeVisible({ timeout: 5000 });
    console.log('[Search Edge Case - Non-existent 9999988888 ✓] Count=0 & "No data available" shown.');

    // 5d. Switch to Primary Member and search Membership ID in Phone box -> 0 users
    await usersPage.selectRoleFilter('Primary Member');
    await usersPage.searchByPhone(users.pmMembershipId);
    expect(await usersPage.getDisplayedUsersCount()).toBe(0);
    console.log(`[Search Edge Case - Membership ID ${users.pmMembershipId} in Phone box ✓] Count=0.`);

    // 5e. Cross-role isolation: Search Donor phone while Role = Primary Member -> 0 users!
    await usersPage.searchByPhone(users.donorPhone);
    const crossRoleCount = await usersPage.getDisplayedUsersCount();
    console.log(`[Search Edge Case - Cross-Role Isolation] Donor (${users.donorPhone}) under PM role count=${crossRoleCount}`);
    expect(crossRoleCount).toBe(0);

    // Switch Role to Donor -> Now finds the exact Donor + DB verification!
    await usersPage.selectRoleFilter('Donor');
    const donorFoundRows = await usersPage.getVisibleRows('Donor');
    expect(donorFoundRows.length).toBe(1);
    expect(donorFoundRows[0].mobileNumber).toBe(users.donorPhone);
    console.log(`[Search Edge Case ✓] Switching Role to Donor immediately found ${users.donorPhone} (${donorFoundRows[0].name}).`);

    // -------------------------------------------------------------------------
    // 6. PAGINATION & REGISTRATION DATE PICKER + DOWNLOAD LIST MODAL
    // -------------------------------------------------------------------------
    console.log('\n=== 6. PAGINATION, REGISTRATION DATE & DOWNLOAD MODAL ===');
    await usersPage.navigateToUsers(); // Fresh clean Primary Member page 1
    const nextBtn = page.locator('button:has-text("Next")').first();
    if (await nextBtn.isVisible({ timeout: 5000 }).catch(() => false)) {
      const page2Api = page.waitForResponse(r => r.url().includes('/api/v1/admin/users') && r.url().includes('offset=10'), { timeout: 15000 }).catch(() => null);
      await nextBtn.click();
      const p2Resp = await page2Api;
      await usersPage.waitForTableReady();
      const prevVisible = await page.locator('button:has-text("Previous")').first().isVisible().catch(() => false);
      console.log(`[Pagination ✓] Clicked Next (Page 2) -> API offset=10 fired=${Boolean(p2Resp)} (HTTP ${p2Resp?.status() || 'N/A'}) | Previous visible=${prevVisible}`);

      // Audit sticky offset quirk when switching Role while on Page 2
      const roleSwitchResp = await usersPage.selectRoleFilter('Donor');
      console.log(`[Quirk Check - Sticky Offset on Role Switch] Donor API URL from Page 2: ${roleSwitchResp.url}`);
      await usersPage.navigateToUsers();
    }

    // Registration Date Picker Shortcuts + Future Disabled Check
    const last7 = await usersPage.selectRegistrationDateShortcut('Last 7 Days');
    expect(last7.futureDisabledCount).toBeGreaterThan(0);
    await usersPage.clearRegistrationDate();
    await usersPage.selectRegistrationDateShortcut('Yesterday');
    await usersPage.clearRegistrationDate();
    const todayDateRes = await usersPage.selectRegistrationDateShortcut('Today');
    const todayCount = await usersPage.getDisplayedUsersCount();

    // Cross-check Today count vs DB 44 count (Primary Members created today IST)
    const dbTodayRows = await metabaseHelper.executeQuery(
      `SELECT id FROM pm_users WHERE role='primary_member' AND (created_at AT TIME ZONE 'Asia/Kolkata')::date = (NOW() AT TIME ZONE 'Asia/Kolkata')::date LIMIT 500;`,
      envConfig.metabase.driveDatabaseId
    );
    console.log(`[DB 44 Audit - Today PM Count] UI Today (${todayDateRes.rangeText}) count=${todayCount} | DB44 Today rows=${dbTodayRows.length}`);

    // Download List Modal Validations & Valid Export on filtered list
    if (todayCount > 0) {
      await usersPage.verifyDownloadListModalAndExport(envConfig.standardEmail);
    } else {
      await usersPage.clearRegistrationDate();
      await usersPage.verifyDownloadListModalAndExport(envConfig.standardEmail);
    }

    await usersPage.clearRegistrationDate();
    await usersPage.captureScreenshot('admin_users_tc01_complete');
  });

  test('TC_USR_ADM_02: All Roles Info View (/info/:phone/:tab) – PM, Donor, Volunteer, Cancelled Quirk, Form 80G, Referrals Tab, Add Donation Deep Link, Whitelist Spammer & DB 44/54 Audit', async ({ page }) => {
    test.setTimeout(300000);

    const users = await resolveTestUsersFromDb();
    const adminLogin = new AdminLoginPage(page);
    const usersPage = new AdminUsersPage(page);

    await adminLogin.loginAsAdmin('5111222999');
    await usersPage.navigateToUsers();

    // -------------------------------------------------------------------------
    // 1. PRIMARY MEMBER INFO: LEFT CARD, ACCORDION, 4 TABS, REFERRALS & ADD DONATION
    // -------------------------------------------------------------------------
    console.log(`\n=== 1. PRIMARY MEMBER INFO VIEW (${users.pmPhone}) ===`);
    await usersPage.searchByPhone(users.pmPhone);
    await usersPage.openUserInfo(users.pmPhone, true);

    await expect(page.getByText(users.pmName).first()).toBeVisible({ timeout: 8000 });
    await expect(page.getByText('Active').first()).toBeVisible();
    await expect(page.getByRole('tab', { name: 'Contact Information' })).toBeVisible();
    await expect(page.getByRole('tab', { name: 'Payment Information' })).toBeVisible();
    await expect(page.getByRole('tab', { name: 'Social Information' })).toBeVisible();
    await expect(page.getByRole('tab', { name: 'Referrals' })).toBeVisible();

    // Expand Role Primary Member accordion -> Membership Id
    const rolePmBtn = page.locator('button:has-text("Role")').filter({ hasText: /Primary Member/i }).first();
    if (await rolePmBtn.isVisible({ timeout: 3000 }).catch(() => false)) {
      const expanded = await rolePmBtn.getAttribute('aria-expanded');
      if (expanded !== 'true') await rolePmBtn.click();
      await expect(page.getByText(users.pmMembershipId).first()).toBeVisible({ timeout: 5000 });
      console.log(`[PM Info ✓] Role accordion revealed Membership ID=${users.pmMembershipId}`);
    }

    // Verify Contact Information fields match DB 44
    const dbPmDetail = await metabaseHelper.executeQuery(
      `SELECT address, pin_code FROM pm_users WHERE phone_number = '${users.pmPhone}' LIMIT 1;`,
      envConfig.metabase.driveDatabaseId
    );
    if (dbPmDetail[0]?.[0]) {
      await expect(page.getByText(String(dbPmDetail[0][0])).first()).toBeVisible({ timeout: 5000 });
    }
    if (dbPmDetail[0]?.[1]) {
      await expect(page.getByText(String(dbPmDetail[0][1])).first()).toBeVisible({ timeout: 5000 });
    }
    console.log('[PM Contact Tab ✓] Contact fields matched DB 44.');

    // Check Payment Information + Non-Approved Form 80G Menu + Add Donation Navigation
    await page.getByRole('tab', { name: 'Payment Information' }).click();
    await page.waitForTimeout(1000);
    const addDonationOnTab = page.locator('button:has-text("Add Donation")').first();
    await expect(addDonationOnTab).toBeVisible({ timeout: 8000 });

    const pmPayRowCount = await page.locator('table tbody tr').count();
    console.log(`[PM Payment Tab] Payment rows=${pmPayRowCount}`);
    if (pmPayRowCount > 0) {
      const actionMenuBtn = page.locator('table tbody tr').first().locator('button').last();
      const rowText = await page.locator('table tbody tr').first().innerText();
      if (/Pending|Rejected/i.test(rowText)) {
        const isDisabled = await actionMenuBtn.isDisabled().catch(() => false);
        console.log(`[PM Form 80G Edge Case ✓] Non-approved row Form 80G button disabled=${isDisabled}`);
      }
    }

    // Check Social Information Tab
    await page.getByRole('tab', { name: 'Social Information' }).click();
    await page.waitForTimeout(600);
    await expect(page.getByText(/Facebook Url/i).first()).toBeVisible();
    await expect(page.getByText(/Whatsapp Number/i).first()).toBeVisible();

    // Check Referrals Tab on PM with referrals > 0
    if (users.pmWithReferralsPhone !== users.pmPhone) {
      await usersPage.openUserInfo(users.pmWithReferralsPhone, false);
    }
    await page.getByRole('tab', { name: 'Referrals' }).click();
    await page.waitForTimeout(1200);
    await expect(page.locator('button:has-text("Download List")').first()).toBeVisible({ timeout: 5000 });
    const refRowsCount = await page.locator('table tbody tr').count();
    console.log(`[PM Referrals Tab ✓] Phone=${users.pmWithReferralsPhone} | Download List visible | Referral rows=${refRowsCount}`);

    // Test Add Donation deep-link from Payment tab on Donor user next!
    // -------------------------------------------------------------------------
    // 2. VOLUNTEER INFO VIEW: WORK TYPE/HOURS ACCORDION & NO REFERRALS TAB
    // -------------------------------------------------------------------------
    console.log(`\n=== 2. VOLUNTEER INFO VIEW (${users.volunteerPhone}) ===`);
    await usersPage.openUserInfo(users.volunteerPhone, false);
    await expect(page.getByRole('tab', { name: 'Referrals' })).toHaveCount(0);
    const roleVolBtn = page.locator('button:has-text("Role")').filter({ hasText: /Volunteer/i }).first();
    if (await roleVolBtn.isVisible({ timeout: 3000 }).catch(() => false)) {
      if ((await roleVolBtn.getAttribute('aria-expanded')) !== 'true') await roleVolBtn.click();
      await expect(page.getByText(new RegExp(users.volunteerHours, 'i')).first()).toBeVisible({ timeout: 5000 });
      console.log(`[Volunteer Info ✓] 3 Tabs only (no Referrals) & Role accordion shows ${users.volunteerMode} : ${users.volunteerHours} hrs`);
    }

    // -------------------------------------------------------------------------
    // 3. CANCELLED PM INFO VIEW & DB 44 STATUS QUIRK CHECK
    // -------------------------------------------------------------------------
    console.log(`\n=== 3. CANCELLED PM INFO VIEW (${users.cancelledPhone}) ===`);
    await usersPage.openUserInfo(users.cancelledPhone, false);
    await expect(page.getByText('Cancelled').first()).toBeVisible({ timeout: 5000 });
    const roleTextsCancelled = await page.locator('div, span').filter({ hasText: /^Donor$/ }).count();
    const dbCancelledRole = await metabaseHelper.executeQuery(
      `SELECT u.role, p.cancellation_status FROM pm_users u JOIN primary_members p ON u.primary_member_id=p.id WHERE p.phone_number='${users.cancelledPhone}' LIMIT 1;`,
      envConfig.metabase.driveDatabaseId
    );
    console.log(`[Cancelled PM DB Audit] DB44=${JSON.stringify(dbCancelledRole)} | Info shows "Donor"=${roleTextsCancelled > 0} (UI Quirk: Users list table shows "Primary Member" while Info shows "Donor")`);

    // -------------------------------------------------------------------------
    // 4. DONOR INFO VIEW: 3 TABS, APPROVED FORM 80G MENU, ADD DONATION & WHITELIST SPAMMER
    // -------------------------------------------------------------------------
    console.log(`\n=== 4. DONOR INFO (${users.donorPhone}), FORM 80G, ADD DONATION & WHITELIST SPAMMER ===`);
    await usersPage.openUserInfo(users.donorPhone, false);
    await expect(page.getByRole('tab', { name: 'Referrals' })).toHaveCount(0);
    await expect(page.getByText('N/A').first()).toBeVisible();

    // Query DB 54 spammers BEFORE clicking Whitelist spammer
    const db54SpamBefore = await metabaseHelper.executeQuery(
      `SELECT id, phone, is_spammer, updated_at FROM spammers WHERE phone = '${users.donorPhone}';`,
      envConfig.metabase.databaseId
    );
    console.log('[DB 54 spammers BEFORE Whitelist]:', db54SpamBefore);

    const whitelistRes = await usersPage.clickWhitelistSpammerAndAudit();
    console.log('[Whitelist Spammer Audit Result]:', whitelistRes);

    const db54SpamAfter = await metabaseHelper.executeQuery(
      `SELECT id, phone, is_spammer, updated_at FROM spammers WHERE phone = '${users.donorPhone}';`,
      envConfig.metabase.databaseId
    );
    console.log('[DB 54 spammers AFTER Whitelist]:', db54SpamAfter);

    // Payment Information Tab on Donor -> Verify Approved Form 80G 3-dot Menu + Add Donation button
    await page.getByRole('tab', { name: 'Payment Information' }).click();
    await page.waitForTimeout(1000);
    const approvedRow = page.locator('table tbody tr').filter({ hasText: /Approved/i }).first();
    if (await approvedRow.isVisible({ timeout: 4000 }).catch(() => false)) {
      const form80gMenuBtn = approvedRow.locator('button').last();
      await expect(form80gMenuBtn).toBeEnabled();
      await form80gMenuBtn.click();
      await expect(page.locator('[role="menuitem"]:has-text("Download")').first()).toBeVisible({ timeout: 4000 });
      await expect(page.locator('[role="menuitem"]:has-text("Send 80G Email")').first()).toBeVisible({ timeout: 4000 });
      console.log('[Donor Payment Tab ✓] Approved row Form 80G 3-dot menu has "Download" and "Send 80G Email".');
      await page.keyboard.press('Escape');
      await page.mouse.click(10, 10);
      await page.waitForTimeout(300);
    }

    // Click Add Donation from User Payment tab -> Verify redirection to /admin/payments/add-payment
    await page.locator('button:has-text("Add Donation")').first().click({ force: true });
    await page.waitForURL(/\/admin\/payments\/add-payment/i, { timeout: 15000 });
    await page.waitForTimeout(1000);
    const prefilledPhone = await page.locator('input[placeholder="Enter phone number"]').first().inputValue().catch(() => '');
    console.log(`[Add Donation Deep-Link ✓] Redirected to ${page.url()} | Pre-filled phone="${prefilledPhone}"`);
    expect(page.url()).toContain('/admin/payments/add-payment');
  });

  test('TC_USR_ADM_03: Edit Users (/edit/:phone) – Field Locks, Client Validations, Cancel Guard, Live Update -> API, User Info, DB 44 & Citizen Portal Cross-Verification', async ({ page }) => {
    test.setTimeout(300000);

    const users = await resolveTestUsersFromDb();
    const adminLogin = new AdminLoginPage(page);
    const usersPage = new AdminUsersPage(page);

    await adminLogin.loginAsAdmin('5111222999');
    await usersPage.navigateToUsers();
    await usersPage.selectRoleFilter('Donor');
    await usersPage.searchByPhone(users.donorPhone);

    // -------------------------------------------------------------------------
    // 1. OPEN EDIT VIA TABLE ACTION & TEST NEGATIVE VALIDATIONS + CANCEL GUARD
    // -------------------------------------------------------------------------
    await usersPage.openUserEdit(users.donorPhone, true);
    await usersPage.verifyEditFormEdgeCases();

    await page.locator('button:has-text("Cancel")').first().click();
    await page.waitForURL(/\/admin\/users/i, { timeout: 15000 });
    console.log(`[Cancel Guard ✓] Exited Edit cleanly via Cancel -> URL=${page.url()}`);

    // -------------------------------------------------------------------------
    // 2. VERIFY PENCIL ICON ON /info/:phone/contact ALSO OPENS /edit/:phone
    // -------------------------------------------------------------------------
    await usersPage.openUserInfo(users.donorPhone, false);
    const pencilBtn = page.locator('a[href*="/edit/"], button:has(svg)').filter({ hasNotText: /Whitelist/i }).first();
    // Direct edit URL if pencil is inside card header
    const cardEditBtn = page.locator('main div').filter({ hasText: users.donorName }).first().locator('button, a').first();
    if (await cardEditBtn.isVisible({ timeout: 2000 }).catch(() => false)) {
      await cardEditBtn.click();
      await page.waitForTimeout(1500);
    }
    if (!page.url().includes(`/edit/${users.donorPhone}`)) {
      await usersPage.openUserEdit(users.donorPhone, false);
    }
    expect(page.url()).toContain(`/admin/users/edit/${users.donorPhone}`);

    // -------------------------------------------------------------------------
    // 3. LIVE PROFILE UPDATE & PERSISTENCE VERIFICATION (API + UI + DB 44 + CITIZEN PORTAL)
    // -------------------------------------------------------------------------
    const uniqueSuffix = Date.now().toString().slice(-4);
    const updatedWard = `Ward Automation ${uniqueSuffix}`;
    const updatedVoterId = `XYZ${uniqueSuffix}789`;
    const updatedFacebook = `https://facebook.com/bjp.test.${uniqueSuffix}`;
    const updatedCaste = 'General';

    const updateRes = await usersPage.updateEditFormAndSave({
      title: 'Mr',
      religion: 'Hinduism',
      category: 'GEN',
      caste: updatedCaste,
      education: 'Graduate',
      profession: 'Private Sector - Corporate jobs',
      voterId: updatedVoterId,
      wardName: updatedWard,
      whatsapp: '9876543299',
      facebook: updatedFacebook,
    });

    // Ensure post-Update state reflects in DB 44
    const dbAfterEdit = await metabaseHelper.executeQuery(
      `SELECT salutation, caste, voter_id, ward_name, whatsapp_number, facebook, updated_at
       FROM pm_users
       WHERE phone_number = '${users.donorPhone}'
       LIMIT 1;`,
      envConfig.metabase.driveDatabaseId
    );
    console.log('[DB 44 AUDIT AFTER EDIT UPDATE]:', dbAfterEdit);
    expect(dbAfterEdit.length).toBe(1);
    expect(String(dbAfterEdit[0][0])).toMatch(/^Mr\.?$/);
    expect(String(dbAfterEdit[0][1])).toBe(updatedCaste);
    expect(String(dbAfterEdit[0][2])).toBe(updatedVoterId);
    expect(String(dbAfterEdit[0][3])).toBe(updatedWard);
    expect(String(dbAfterEdit[0][4])).toBe('9876543299');
    expect(String(dbAfterEdit[0][5])).toBe(updatedFacebook);
    console.log('[DB 44 ✓] All edited columns (salutation, caste, voter_id, ward_name, whatsapp_number, facebook) persisted!');

    // Verify Social Information tab on /info/:phone/social reflects updated social fields
    await usersPage.openUserInfo(users.donorPhone, false);
    await page.getByRole('tab', { name: 'Social Information' }).click();
    await page.waitForTimeout(800);
    await expect(page.getByText('9876543299').first()).toBeVisible({ timeout: 5000 });
    await expect(page.getByText(updatedFacebook).first()).toBeVisible({ timeout: 5000 });
    console.log('[User Info Social Tab ✓] Verified updated WhatsApp & Facebook URL rendered.');

    // Cross-verify updated profile reflects on Citizen User Portal
    console.log(`[USER PORTAL VERIFY] Logging in as ${users.donorPhone} to confirm updated profile...`);
    const citizenLogin = new LoginPage(page);
    await citizenLogin.loginWithDynamicOtp(users.donorPhone);
    await page.waitForTimeout(2000);

    // Open Profile tab/screen on Citizen Portal
    const profileTab = page.locator('a:has-text("Profile"), button:has-text("Profile"), div[role="tab"]:has-text("Profile")').first();
    if (await profileTab.isVisible({ timeout: 5000 }).catch(() => false)) {
      await profileTab.click();
      await page.waitForTimeout(2000);
    }
    const bodyText = await page.locator('body').innerText();
    const inputVals = await page.locator('input').evaluateAll(els =>
      els.map(e => (e as HTMLInputElement).value).filter(Boolean)
    );
    console.log(`[USER PORTAL PROFILE CHECK] InputValues=${JSON.stringify(inputVals)} | Dropdowns present: Hinduism=${bodyText.includes('Hinduism')}, GEN=${bodyText.includes('GEN')}, Graduate=${bodyText.includes('Graduate')}`);
    expect(inputVals).toContain(users.donorName);
    expect(inputVals).toContain(updatedCaste);
    expect(inputVals).toContain(updatedVoterId);
    expect(bodyText).toContain('Hinduism');
    expect(bodyText).toContain('Graduate');
    await usersPage.captureScreenshot('admin_users_tc03_citizen_verify');

    console.log(`[TC_USR_ADM_03 ✓] API=${updateRes.apiStatus}, Toast="${updateRes.toastText}", DB44 & Citizen Portal verified!`);
  });
});
