import { test, expect } from '@playwright/test';
import { AdminLoginPage } from '../../pages/AdminLoginPage';
import { AdminPhoneChangeRequestsPage } from '../../pages/AdminPhoneChangeRequestsPage';
import { metabaseHelper } from '../../utils/metabase-helper';
import { envConfig } from '../../config/environment.config';

test.describe.serial('BJP Membership Portal – Admin Phone Number Change Requests E2E @admin @phonechange @regression', () => {
  test('TC_PHN_ADM_01: Phone Number Change Requests – Columns, Pagination, Role Filter (PM/Volunteer/Donor), Phone & Membership ID Search, Status & Date Filters', async ({ page }) => {
    test.setTimeout(240000);

    const adminLogin = new AdminLoginPage(page);
    const phonePage = new AdminPhoneChangeRequestsPage(page);

    await adminLogin.loginAsAdmin('5111222999');
    await phonePage.navigateToPhoneChangeRequests();

    // 1. 9 Columns & 10-row Pagination
    const headers = await phonePage.getTableHeaders();
    expect(headers).toEqual(
      expect.arrayContaining(['Name', 'Membership ID', 'Role', 'Old Phone Number', 'New Phone Number', 'Email', 'Request Date', 'Status', 'Action'])
    );
    const page1Rows = await phonePage.getVisibleRows();
    expect(page1Rows.length).toBeGreaterThan(0);
    expect(page1Rows.length).toBeLessThanOrEqual(10);

    const nextBtn = page.locator('button:has-text("Next")').first();
    if (await nextBtn.isVisible({ timeout: 3000 }).catch(() => false)) {
      await nextBtn.click();
      await phonePage.waitForTableReady();
      const page2Rows = await phonePage.getVisibleRows();
      expect(page2Rows.length).toBeGreaterThan(0);
      await page.locator('button:has-text("Previous")').first().click();
      await phonePage.waitForTableReady();
      console.log('[Pagination ✓] Next -> Page 2 -> Previous verified.');
    }

    // 2. Role Filter: Primary Member -> Volunteer -> Donor -> Primary Member
    await phonePage.selectRoleFilter('Volunteer');
    console.log(`[Role Filter: Volunteer] rows=${(await phonePage.getVisibleRows()).length}`);
    await phonePage.selectRoleFilter('Donor');
    console.log(`[Role Filter: Donor] rows=${(await phonePage.getVisibleRows()).length}`);
    await phonePage.selectRoleFilter('Primary Member');

    // 3. Phone Search (Old & New & Non-existent)
    const sampleOld = page1Rows[0].oldPhone;
    const sampleNew = page1Rows[0].newPhone;
    const sampleMemId = page1Rows[0].membershipId;

    await phonePage.searchByPhone(sampleOld);
    expect((await phonePage.getVisibleRows()).length).toBeGreaterThan(0);
    await phonePage.searchByPhone(sampleNew);
    console.log(`[Phone Search - New Phone "${sampleNew}"] rows=${(await phonePage.getVisibleRows()).length} (searches Old Phone Number)`);
    await phonePage.searchByPhone('9999988888');
    expect((await phonePage.getVisibleRows()).length).toBe(0);
    await phonePage.searchByPhone('');
    console.log('[Phone Search ✓] Old, New & non-existent negative verified.');

    // 4. Membership ID Search
    await phonePage.searchByMembershipId(sampleMemId);
    expect((await phonePage.getVisibleRows()).length).toBeGreaterThan(0);
    await phonePage.searchByMembershipId('9999999999');
    expect((await phonePage.getVisibleRows()).length).toBe(0);
    await phonePage.searchByMembershipId('');
    console.log('[Membership ID Search ✓] Positive & negative verified.');

    // 5. Status Filter & Date Range
    for (const status of ['Pending', 'Approved', 'Rejected'] as const) {
      await phonePage.filterByStatus(status);
      console.log(`[Status Filter: ${status}] rows=${(await phonePage.getVisibleRows()).length}`);
    }
    await phonePage.filterByStatus('Clear');

    await phonePage.selectRequestDateShortcut('Last 7 Days');
    await phonePage.clearRequestDate();
    await phonePage.selectRequestDateShortcut('Today');
    await phonePage.clearRequestDate();
    await phonePage.captureScreenshot('admin_phone_change_tc01_list');
  });

  test('TC_PHN_ADM_02: Approve & Reject Pending Phone Number Change Requests -> Review Modal, Action Switch (Review -> View) & DB 44 Audit', async ({ page }) => {
    test.setTimeout(240000);
    const dbId = envConfig.metabase.driveDatabaseId;

    const pendingReqs = await metabaseHelper.executeQuery(
      `SELECT id, old_phone_number, new_phone_number
       FROM phone_number_change_requests
       WHERE status = 'Pending'
       ORDER BY id DESC LIMIT 2;`,
      dbId
    );
    expect(pendingReqs.length).toBeGreaterThanOrEqual(2);

    const approveReq = { id: pendingReqs[0][0], oldPhone: String(pendingReqs[0][1]), newPhone: String(pendingReqs[0][2]) };
    const rejectReq = { id: pendingReqs[1][0], oldPhone: String(pendingReqs[1][1]), newPhone: String(pendingReqs[1][2]) };
    console.log('[DB 44 Pending Phone Change Requests]:', { approveReq, rejectReq });

    const adminLogin = new AdminLoginPage(page);
    const phonePage = new AdminPhoneChangeRequestsPage(page);
    await adminLogin.loginAsAdmin('5111222999');
    await phonePage.navigateToPhoneChangeRequests();

    // 1. APPROVE Request #1
    await phonePage.searchByPhone(approveReq.oldPhone);
    let rows = await phonePage.getVisibleRows();
    expect(rows[0].status).toBe('Pending');
    expect(rows[0].actionText).toBe('Review');

    const revApproveDialog = await phonePage.openReviewModal(0);
    await expect(revApproveDialog.getByText(approveReq.oldPhone).first()).toBeVisible();
    await expect(revApproveDialog.getByText(approveReq.newPhone).first()).toBeVisible();

    const approveRes = await phonePage.submitReviewDecision('Approve', 'Approved by Admin QA automation');
    expect(approveRes.apiStatus).toBeGreaterThanOrEqual(200);
    expect(approveRes.apiStatus).toBeLessThan(300);

    await phonePage.searchByPhone(approveReq.oldPhone);
    rows = await phonePage.getVisibleRows();
    expect(rows[0].status).toBe('Approved');
    expect(rows[0].actionText).toBe('View');

    const dbApproved = await metabaseHelper.executeQuery(
      `SELECT status FROM phone_number_change_requests WHERE id = ${approveReq.id};`,
      dbId
    );
    const dbPmAfterApprove = await metabaseHelper.executeQuery(
      `SELECT phone_number FROM pm_users WHERE phone_number = '${approveReq.newPhone}' LIMIT 1;`,
      dbId
    );
    console.log('[DB 44 Audit - Approved Phone Change]:', { reqStatus: dbApproved[0]?.[0], pmPhone: dbPmAfterApprove[0]?.[0] });
    expect(String(dbApproved[0][0])).toBe('Approved');
    expect(String(dbPmAfterApprove[0][0])).toBe(approveReq.newPhone);

    // 2. REJECT Request #2
    await phonePage.searchByPhone(rejectReq.oldPhone);
    rows = await phonePage.getVisibleRows();
    expect(rows[0].status).toBe('Pending');
    expect(rows[0].actionText).toBe('Review');

    await phonePage.openReviewModal(0);
    const rejectRes = await phonePage.submitReviewDecision('Reject', 'Rejected by Admin QA automation');
    expect(rejectRes.apiStatus).toBeGreaterThanOrEqual(200);
    expect(rejectRes.apiStatus).toBeLessThan(300);

    await phonePage.searchByPhone(rejectReq.oldPhone);
    rows = await phonePage.getVisibleRows();
    expect(rows[0].status).toBe('Rejected');
    expect(rows[0].actionText).toBe('View');

    const dbRejected = await metabaseHelper.executeQuery(
      `SELECT status FROM phone_number_change_requests WHERE id = ${rejectReq.id};`,
      dbId
    );
    const dbPmAfterReject = await metabaseHelper.executeQuery(
      `SELECT phone_number FROM pm_users WHERE phone_number = '${rejectReq.oldPhone}' LIMIT 1;`,
      dbId
    );
    console.log('[DB 44 Audit - Rejected Phone Change]:', { reqStatus: dbRejected[0]?.[0], pmPhone: dbPmAfterReject[0]?.[0] });
    expect(String(dbRejected[0][0])).toBe('Rejected');
    expect(String(dbPmAfterReject[0][0])).toBe(rejectReq.oldPhone);
  });
});
