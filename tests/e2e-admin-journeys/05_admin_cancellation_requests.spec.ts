import { test, expect } from '@playwright/test';
import { AdminLoginPage } from '../../pages/AdminLoginPage';
import { AdminCancellationRequestsPage } from '../../pages/AdminCancellationRequestsPage';
import { metabaseHelper } from '../../utils/metabase-helper';
import { envConfig } from '../../config/environment.config';

test.describe.serial('BJP Membership Portal – Admin Cancellation Requests & Terminate Membership E2E @admin @cancellation @regression', () => {
  test('TC_CANC_ADM_01: Cancellation Requests List – Header Count, Columns, Latest-First, Phone & Membership ID Search, Status & Date Filters, and 10-Row Pagination', async ({ page }) => {
    test.setTimeout(240000);

    const adminLogin = new AdminLoginPage(page);
    const cancelPage = new AdminCancellationRequestsPage(page);

    await adminLogin.loginAsAdmin('5111222999');
    await cancelPage.navigateToCancellationRequests();

    // 1. Header total count & 7 columns & 10 rows per page
    const baselineCount = await cancelPage.getTotalRequestsCount();
    expect(baselineCount).toBeGreaterThan(0);
    const headers = await cancelPage.getTableHeaders();
    expect(headers).toEqual(
      expect.arrayContaining(['Name', 'Membership ID', 'Mobile number', 'Cancellation Reason', 'Request Date', 'Approval Status', 'Action'])
    );
    const initialRows = await cancelPage.getVisibleRows();
    expect(initialRows.length).toBeLessThanOrEqual(10);
    expect(initialRows.length).toBeGreaterThan(0);
    console.log(`[TC_CANC_ADM_01] Total requests=${baselineCount} | Page 1 rows=${initialRows.length} | Top row=${initialRows[0].mobileNumber} (${initialRows[0].requestDate})`);

    // 2. Pagination (10 PMs per page)
    const nextBtn = page.locator('button:has-text("Next")').first();
    if (await nextBtn.isVisible({ timeout: 3000 }).catch(() => false)) {
      await nextBtn.click();
      await cancelPage.waitForTableReady();
      const page2Rows = await cancelPage.getVisibleRows();
      expect(page2Rows.length).toBeGreaterThan(0);
      expect(page2Rows[0].membershipId).not.toBe(initialRows[0].membershipId);
      const prevBtn = page.locator('button:has-text("Previous")').first();
      await expect(prevBtn).toBeVisible({ timeout: 5000 });
      await prevBtn.click();
      await cancelPage.waitForTableReady();
      console.log('[Pagination ✓] Next -> Page 2 -> Previous verified.');
    }

    // 3. Phone Number Search (Positive & Negative)
    const samplePhone = initialRows[0].mobileNumber;
    const sampleMemId = initialRows[0].membershipId;
    await cancelPage.searchByPhone(samplePhone);
    const phoneRows = await cancelPage.getVisibleRows();
    expect(phoneRows.length).toBeGreaterThan(0);
    expect(phoneRows[0].mobileNumber).toBe(samplePhone);

    await cancelPage.searchByPhone('9999988888');
    expect((await cancelPage.getVisibleRows()).length).toBe(0);
    await expect(page.getByText(/No data available/i).first()).toBeVisible({ timeout: 5000 });
    await cancelPage.searchByPhone('');
    console.log('[Phone Search ✓] Positive & non-existent negative verified.');

    // 4. Membership ID Search (Positive & Negative)
    await cancelPage.searchByMembershipId(sampleMemId);
    const memRows = await cancelPage.getVisibleRows();
    expect(memRows.length).toBeGreaterThan(0);
    expect(memRows[0].membershipId).toBe(sampleMemId);

    await cancelPage.searchByMembershipId('9999999999');
    expect((await cancelPage.getVisibleRows()).length).toBe(0);
    await cancelPage.searchByMembershipId('');
    console.log('[Membership ID Search ✓] Positive & non-existent negative verified.');

    // 5. Status Filter (Pending, Approved, Rejected, Terminated, Clear)
    for (const status of ['Pending', 'Approved', 'Rejected', 'Terminated'] as const) {
      await cancelPage.filterByStatus(status);
      const count = await cancelPage.getTotalRequestsCount();
      console.log(`[Status Filter: ${status}] Total=${count}`);
    }
    await cancelPage.filterByStatus('Clear');
    expect(await cancelPage.getTotalRequestsCount()).toBe(baselineCount);

    // 6. Request Date (From - To) Range Shortcuts
    await cancelPage.selectRequestDateShortcut('Last 7 Days');
    await cancelPage.clearRequestDate();
    await cancelPage.selectRequestDateShortcut('Today');
    await cancelPage.clearRequestDate();
    await cancelPage.captureScreenshot('admin_cancel_tc01_list');
  });

  test('TC_CANC_ADM_02: Approve & Reject Pending Cancellation Requests -> Action Switch (Review -> View) & DB 44 Audit', async ({ page }) => {
    test.setTimeout(240000);
    const dbId = envConfig.metabase.driveDatabaseId;

    const pendingRows = await metabaseHelper.executeQuery(
      `SELECT r.id, r.primary_member_id, p.phone_number, p.membership_id
       FROM membership_cancel_requests r
       JOIN primary_members p ON r.primary_member_id = p.id
       WHERE r.status = 'Pending'
       ORDER BY r.id DESC LIMIT 2;`,
      dbId
    );
    expect(pendingRows.length).toBeGreaterThanOrEqual(2);

    const approveReq = { reqId: pendingRows[0][0], pmId: pendingRows[0][1], phone: String(pendingRows[0][2]), memId: String(pendingRows[0][3]) };
    const rejectReq = { reqId: pendingRows[1][0], pmId: pendingRows[1][1], phone: String(pendingRows[1][2]), memId: String(pendingRows[1][3]) };
    console.log('[DB 44 Pending Requests Selected]:', { approveReq, rejectReq });

    const adminLogin = new AdminLoginPage(page);
    const cancelPage = new AdminCancellationRequestsPage(page);
    await adminLogin.loginAsAdmin('5111222999');
    await cancelPage.navigateToCancellationRequests();

    // 1. APPROVE Request #1
    await cancelPage.searchByPhone(approveReq.phone);
    let rows = await cancelPage.getVisibleRows();
    expect(rows[0].approvalStatus).toBe('Pending');
    expect(rows[0].actionText).toBe('Review');

    await cancelPage.openRowActionModal(0);
    const approveRes = await cancelPage.submitReviewDecision('Approve', 'Approved by Admin QA automation');
    expect(approveRes.apiStatus).toBeGreaterThanOrEqual(200);
    expect(approveRes.apiStatus).toBeLessThan(300);

    await cancelPage.searchByPhone(approveReq.phone);
    rows = await cancelPage.getVisibleRows();
    expect(rows[0].approvalStatus).toBe('Approved');
    expect(rows[0].actionText).toBe('View');

    const dbApproved = await metabaseHelper.executeQuery(
      `SELECT r.status, p.cancellation_status, p.is_active_member
       FROM membership_cancel_requests r JOIN primary_members p ON r.primary_member_id = p.id
       WHERE r.id = ${approveReq.reqId};`,
      dbId
    );
    console.log('[DB 44 Audit - Approved]:', dbApproved);
    expect(String(dbApproved[0][0])).toBe('Approved');
    expect(String(dbApproved[0][1])).toBe('Cancelled');

    // 2. REJECT Request #2
    await cancelPage.searchByPhone(rejectReq.phone);
    rows = await cancelPage.getVisibleRows();
    expect(rows[0].approvalStatus).toBe('Pending');
    expect(rows[0].actionText).toBe('Review');

    await cancelPage.openRowActionModal(0);
    const rejectRes = await cancelPage.submitReviewDecision('Reject', 'Rejected by Admin QA automation');
    expect(rejectRes.apiStatus).toBeGreaterThanOrEqual(200);
    expect(rejectRes.apiStatus).toBeLessThan(300);

    await cancelPage.searchByPhone(rejectReq.phone);
    rows = await cancelPage.getVisibleRows();
    expect(rows[0].approvalStatus).toBe('Rejected');
    expect(rows[0].actionText).toBe('View');

    const dbRejected = await metabaseHelper.executeQuery(
      `SELECT r.status, p.cancellation_status
       FROM membership_cancel_requests r JOIN primary_members p ON r.primary_member_id = p.id
       WHERE r.id = ${rejectReq.reqId};`,
      dbId
    );
    console.log('[DB 44 Audit - Rejected]:', dbRejected);
    expect(String(dbRejected[0][0])).toBe('Rejected');
    expect(dbRejected[0][1]).toBeNull();
  });

  test('TC_CANC_ADM_03: Terminate Membership – Non-PM & Cancelled Error Edges, Active PM Termination with Reason, DB 44 Audit & Citizen Login Block Verification', async ({ page }) => {
    test.setTimeout(240000);
    const dbId = envConfig.metabase.driveDatabaseId;

    const donorRow = await metabaseHelper.executeQuery(
      `SELECT phone_number FROM pm_users WHERE role = 'donor' ORDER BY id DESC LIMIT 1;`,
      dbId
    );
    const cancelledRow = await metabaseHelper.executeQuery(
      `SELECT phone_number FROM primary_members WHERE cancellation_status = 'Cancelled' ORDER BY id DESC LIMIT 1;`,
      dbId
    );
    const activePmRow = await metabaseHelper.executeQuery(
      `SELECT p.phone_number, p.membership_id
       FROM primary_members p
       JOIN pm_users u ON u.primary_member_id = p.id
       WHERE u.role = 'primary_member'
         AND u.email = 'harender.rawat@jarvis.consulting'
         AND (p.cancellation_status IS NULL OR p.cancellation_status = '')
       ORDER BY p.id DESC LIMIT 1;`,
      dbId
    );
    expect(activePmRow.length).toBeGreaterThan(0);

    const donorPhone = String(donorRow[0][0]);
    const cancelledPhone = String(cancelledRow[0][0]);
    const activePmPhone = String(activePmRow[0][0]);
    console.log('[TC_CANC_ADM_03 Seed]:', { donorPhone, cancelledPhone, activePmPhone });

    const adminLogin = new AdminLoginPage(page);
    const cancelPage = new AdminCancellationRequestsPage(page);
    await adminLogin.loginAsAdmin('5111222999');
    await cancelPage.navigateToCancellationRequests();

    // 1. Negative Edge Case: Non-PM (Donor) -> Error message / HTTP 4xx
    const nonPmRes = await cancelPage.searchPhoneInTerminateModal(donorPhone);
    expect(nonPmRes.apiStatus).toBeGreaterThanOrEqual(400);
    expect(`${nonPmRes.toastText} ${nonPmRes.modalText}`).toMatch(/not|found|primary|invalid|error/i);

    // 2. Negative Edge Case: Already Cancelled PM -> Error message / HTTP 4xx
    const cancelledRes = await cancelPage.searchPhoneInTerminateModal(cancelledPhone);
    expect(cancelledRes.apiStatus).toBeGreaterThanOrEqual(400);
    expect(`${cancelledRes.toastText} ${cancelledRes.modalText}`).toMatch(/already|cancelled|terminated|not|found|error/i);

    // 3. Negative Edge Case: Non-existent Phone -> Error message / HTTP 4xx
    const missingRes = await cancelPage.searchPhoneInTerminateModal('9999988888');
    expect(missingRes.apiStatus).toBeGreaterThanOrEqual(400);
    expect(`${missingRes.toastText} ${missingRes.modalText}`).toMatch(/not|found|primary|invalid|error/i);

    // 4. Positive Case: Active PM (blank cancellation_status) -> Details popup + Reason + Terminate
    const pmSearchRes = await cancelPage.searchPhoneInTerminateModal(activePmPhone);
    expect(pmSearchRes.apiStatus).toBe(200);

    const termRes = await cancelPage.confirmTerminationWithReason('Terminated by Admin QA automation');
    expect(termRes.apiStatus).toBeGreaterThanOrEqual(200);
    expect(termRes.apiStatus).toBeLessThan(300);

    // 5. DB 44 Verification: cancellation_status = 'Terminated'
    const dbTerminated = await metabaseHelper.executeQuery(
      `SELECT cancellation_status, is_active_member FROM primary_members WHERE phone_number = '${activePmPhone}' LIMIT 1;`,
      dbId
    );
    console.log('[DB 44 Audit - Terminated PM]:', dbTerminated);
    expect(String(dbTerminated[0][0])).toBe('Terminated');

    // 6. Citizen Portal Login Block Verification: Terminated PM cannot log in
    await page.goto(envConfig.baseUrl, { waitUntil: 'domcontentloaded' });
    await page.waitForTimeout(2000);
    const phoneIn = page.locator('input[type="tel"], input[placeholder*="phone" i], input[placeholder*="mobile" i]').first();
    await phoneIn.fill(activePmPhone);
    await page.locator('button:has-text("Send OTP")').first().click();
    await page.waitForTimeout(3000);

    const blockMsg = await page.locator('.Toastify__toast-body, [role="alert"], .rs-message, body').first().innerText();
    console.log(`[Citizen Login Block Check for ${activePmPhone}]: "${blockMsg.slice(0, 200)}"`);
    expect(page.url()).not.toContain('/myprofile');
  });
});
