import { test, expect } from '@playwright/test';
import { AdminLoginPage } from '../../pages/AdminLoginPage';
import { AdminPaymentsPage, ParsedPaymentRow } from '../../pages/AdminPaymentsPage';

test.describe.serial('BJP Membership Portal – Admin Lists of Payments: Filters Drawer, Search, DateRange, Approval Status & Download (Online & Offline) @admin @payments @filters @regression', () => {
  test('TC_PAY_FLT_01: Online Tab – Default Download Guard (>5L), Phone Search (Positive/Negative/Boundary), Transaction Date Shortcuts, Approval Status, Drawer Filters (IDs, Amount>=, Accordions, Clear All) & CSV Download', async ({ page }) => {
    test.setTimeout(360000);

    const adminLogin = new AdminLoginPage(page);
    const paymentsPage = new AdminPaymentsPage(page);

    await adminLogin.loginAsAdmin('5111222999');
    await paymentsPage.navigateToPayments();
    await paymentsPage.switchTab('Online');

    // -------------------------------------------------------------------------
    // 1. DEFAULT STATE & DOWNLOAD 5,00,000 GUARD
    // -------------------------------------------------------------------------
    console.log('\n=== [ONLINE] 1. DEFAULT COUNT & DOWNLOAD GUARD EDGE CASE ===');
    const baselineCount = await paymentsPage.getTotalTransactionsCount();
    expect(baselineCount).toBeGreaterThan(500000);

    // Without any filter active, Download button MUST be disabled
    expect(await paymentsPage.isDownloadEnabled()).toBeFalsy();
    console.log('[ONLINE] ✓ Verified Download button is DISABLED by default when no filter is applied.');

    // Capture dynamic sample data from Page 1 rows for deterministic assertions
    const sampleRows: ParsedPaymentRow[] = await paymentsPage.getVisibleRows('Online');
    expect(sampleRows.length).toBeGreaterThan(0);

    const rowWithPhone = sampleRows.find(r => /^\d{10}$/.test(r.mobileNumber)) || sampleRows[0];
    const rowWithMemberId = sampleRows.find(r => /^\d{8,12}$/.test(r.membershipId));
    const rowWithTrackingId = sampleRows.find(r => r.rawCells[4] && r.rawCells[4].length > 3) || sampleRows[0];

    console.log('[ONLINE] Sample row data:', {
      phone: rowWithPhone.mobileNumber,
      txnId: rowWithPhone.transactionId,
      memberId: rowWithMemberId?.membershipId || 'N/A',
      trackingId: rowWithTrackingId.rawCells[4],
    });

    // Edge case: Filter where count STILL exceeds 5,00,000 (e.g. Approval Status = Approved in Online)
    await paymentsPage.filterByApprovalStatus('Approved');
    const approvedOnlyCount = await paymentsPage.getTotalTransactionsCount();
    const downloadAtApprovedOnly = await paymentsPage.isDownloadEnabled();
    console.log(`[ONLINE] Approved-only count = ${approvedOnlyCount} | Download enabled = ${downloadAtApprovedOnly}`);
    if (approvedOnlyCount > 500000) {
      expect(downloadAtApprovedOnly).toBeFalsy();
      console.log('[ONLINE] ✓ Verified Download stays DISABLED when filtered count exceeds 5,00,000 cap.');
    }
    await paymentsPage.filterByApprovalStatus('Clear');

    // -------------------------------------------------------------------------
    // 2. PHONE NUMBER SEARCH (POSITIVE, NON-EXISTENT, MAXLENGTH / CHAR EDGE CASE)
    // -------------------------------------------------------------------------
    console.log('\n=== [ONLINE] 2. PHONE NUMBER SEARCH & EDGE CASES ===');
    // Verify maxlength="10" constraint
    await paymentsPage.phoneFilterInput.fill('987654321012345');
    const enforcedPhoneVal = await paymentsPage.phoneFilterInput.inputValue();
    console.log(`[ONLINE] Maxlength test input="987654321012345" -> Actual input value="${enforcedPhoneVal}"`);
    expect(enforcedPhoneVal.length).toBeLessThanOrEqual(10);

    // Non-existent phone -> 0 transactions / empty table
    await paymentsPage.filterByPhone('9999900000');
    const nonExistentRows = await paymentsPage.getVisibleRows('Online');
    const nonExistentCount = await paymentsPage.getTotalTransactionsCount();
    console.log(`[ONLINE] Non-existent phone (9999900000): count=${nonExistentCount}, rows=${nonExistentRows.length}`);
    expect(nonExistentRows.length).toBe(0);

    // Positive valid phone search
    await paymentsPage.filterByPhone(rowWithPhone.mobileNumber);
    const phoneFilteredRows = await paymentsPage.getVisibleRows('Online');
    expect(phoneFilteredRows.length).toBeGreaterThan(0);
    for (const r of phoneFilteredRows) {
      expect(r.mobileNumber).toBe(rowWithPhone.mobileNumber);
    }
    expect(await paymentsPage.isDownloadEnabled()).toBeTruthy();
    console.log(`[ONLINE] ✓ Phone search matched ${phoneFilteredRows.length} rows & enabled Download.`);

    // Clear phone
    await paymentsPage.filterByPhone('');
    const restoredAfterPhone = await paymentsPage.getTotalTransactionsCount();
    expect(restoredAfterPhone).toBe(baselineCount);

    // -------------------------------------------------------------------------
    // 3. TRANSACTION DATE RANGE PICKER (LAST 7 DAYS, YESTERDAY, TODAY, CLEAR)
    // -------------------------------------------------------------------------
    console.log('\n=== [ONLINE] 3. TRANSACTION DATE RANGE FILTER ===');
    await paymentsPage.selectTransactionDateShortcut('Last 7 Days');
    const last7Count = await paymentsPage.getTotalTransactionsCount();
    expect(last7Count).toBeLessThanOrEqual(baselineCount);
    console.log(`[ONLINE] Last 7 Days count = ${last7Count} (Baseline = ${baselineCount})`);

    await paymentsPage.selectTransactionDateShortcut('Yesterday');
    const yesterdayCount = await paymentsPage.getTotalTransactionsCount();
    console.log(`[ONLINE] Yesterday count = ${yesterdayCount}`);

    await paymentsPage.selectTransactionDateShortcut('Today');
    const todayCount = await paymentsPage.getTotalTransactionsCount();
    console.log(`[ONLINE] Today count = ${todayCount}`);
    if (todayCount > 0) {
      const todayRows = await paymentsPage.getVisibleRows('Online');
      expect(todayRows.length).toBeGreaterThan(0);
      expect(await paymentsPage.isDownloadEnabled()).toBeTruthy();
    }

    await paymentsPage.clearTransactionDate();
    expect(await paymentsPage.getTotalTransactionsCount()).toBe(baselineCount);
    console.log('[ONLINE] ✓ Cleared Transaction Date filter -> Baseline count restored.');

    // -------------------------------------------------------------------------
    // 4. APPROVAL STATUS DROPDOWN FILTER (PENDING, REJECTED, APPROVED, CLEAR)
    // -------------------------------------------------------------------------
    console.log('\n=== [ONLINE] 4. APPROVAL STATUS DROPDOWN ===');
    for (const status of ['Pending', 'Rejected'] as const) {
      await paymentsPage.filterByApprovalStatus(status);
      const filtered = await paymentsPage.getVisibleRows('Online');
      console.log(`[ONLINE] Approval Status [${status}] returned ${filtered.length} rows on page 1.`);
      for (const r of filtered) {
        expect(r.approvalStatus.toLowerCase()).toBe(status.toLowerCase());
      }
    }
    await paymentsPage.filterByApprovalStatus('Clear');

    // -------------------------------------------------------------------------
    // 5. FILTER DRAWER CONTROLS (TEXT INPUTS, ACCORDIONS, NEGATIVE & CLEAR ALL)
    // -------------------------------------------------------------------------
    console.log('\n=== [ONLINE] 5. FILTER DRAWER FIELDS, ACCORDIONS & CLEAR ALL ===');
    const drawer = await paymentsPage.openFilterDrawer();

    // Verify Online-specific fields visible
    await expect(drawer.locator('input[placeholder="Search by Membership ID"]')).toBeVisible();
    await expect(drawer.locator('input[placeholder="Search by Transaction ID"]')).toBeVisible();
    await expect(drawer.locator('input[placeholder="Search by Tracking ID"]')).toBeVisible();
    await expect(drawer.locator('input[placeholder="Search by Payment amount >="]')).toBeVisible();
    await expect(drawer.getByText(/^Payment Type$/i)).toBeVisible();
    await expect(drawer.getByText(/^Payment Status$/i)).toBeVisible();
    await expect(drawer.getByText(/^Payment Gateway$/i)).toBeVisible();
    await expect(drawer.locator('input[placeholder="Search by Cheque/dd number"]')).toBeHidden();
    await paymentsPage.closeFilterDrawer();

    // 5a. Search by Transaction ID (exact 1 match)
    await paymentsPage.applyDrawerFilters({ transactionId: rowWithPhone.transactionId });
    const txnRows = await paymentsPage.getVisibleRows('Online');
    expect(txnRows.length).toBe(1);
    expect(txnRows[0].transactionId).toBe(rowWithPhone.transactionId);
    console.log(`[ONLINE] ✓ Search by Transaction ID [${rowWithPhone.transactionId}] returned exact 1 record.`);
    await paymentsPage.clearAllDrawerFilters();

    // 5b. Search by Tracking ID
    const targetTrackingId = rowWithTrackingId.rawCells[4];
    if (targetTrackingId) {
      await paymentsPage.applyDrawerFilters({ trackingId: targetTrackingId });
      const trackRows = await paymentsPage.getVisibleRows('Online');
      expect(trackRows.length).toBe(1);
      expect(trackRows[0].rawCells[4]).toBe(targetTrackingId);
      console.log(`[ONLINE] ✓ Search by Tracking ID [${targetTrackingId}] returned exact 1 record.`);
      await paymentsPage.clearAllDrawerFilters();
    }

    // 5c. Search by Membership ID (if available on page 1, plus negative non-existent ID)
    if (rowWithMemberId) {
      await paymentsPage.applyDrawerFilters({ membershipId: rowWithMemberId.membershipId });
      const memberRows = await paymentsPage.getVisibleRows('Online');
      expect(memberRows.length).toBeGreaterThan(0);
      for (const r of memberRows) {
        expect(r.membershipId).toBe(rowWithMemberId.membershipId);
      }
      console.log(`[ONLINE] ✓ Search by Membership ID [${rowWithMemberId.membershipId}] verified.`);
      await paymentsPage.clearAllDrawerFilters();
    }

    await paymentsPage.applyDrawerFilters({ membershipId: '9999999999' });
    expect((await paymentsPage.getVisibleRows('Online')).length).toBe(0);
    console.log('[ONLINE] ✓ Non-existent Membership ID cleanly returned 0 records.');
    await paymentsPage.clearAllDrawerFilters();

    // 5d. Search by Payment Amount >= 2000 & Unrealistic High Amount Edge Case
    await paymentsPage.applyDrawerFilters({ amountGte: 2000 });
    const amtRows = await paymentsPage.getVisibleRows('Online');
    expect(amtRows.length).toBeGreaterThan(0);
    for (const r of amtRows) {
      const val = parseInt(r.paymentAmount.replace(/[^0-9]/g, ''), 10);
      expect(val).toBeGreaterThanOrEqual(2000);
    }
    console.log(`[ONLINE] ✓ Payment Amount >= ₹2,000 verified across ${amtRows.length} rows.`);
    await paymentsPage.clearAllDrawerFilters();

    await paymentsPage.applyDrawerFilters({ amountGte: 99999999 });
    const highAmtRows = await paymentsPage.getVisibleRows('Online');
    for (const r of highAmtRows) {
      const val = parseInt(r.paymentAmount.replace(/[^0-9]/g, ''), 10);
      expect(val).toBeGreaterThanOrEqual(99999999);
    }
    console.log(`[ONLINE] ✓ Payment Amount >= 99999999 returned ${highAmtRows.length} valid matching rows.`);
    await paymentsPage.clearAllDrawerFilters();

    await paymentsPage.applyDrawerFilters({ transactionId: 'NONEXISTENT_TXN_999' });
    expect((await paymentsPage.getVisibleRows('Online')).length).toBe(0);
    console.log('[ONLINE] ✓ Non-existent Transaction ID cleanly returned 0 records.');
    await paymentsPage.clearAllDrawerFilters();

    // 5e. Accordion Radios: Payment Type = Donation, Payment Status = Success, Payment Gateway = RazorPay
    await paymentsPage.applyDrawerFilters({
      paymentType: 'Donation',
      paymentStatus: 'Success',
      paymentGateway: 'RazorPay',
    });
    const combinedOnlineRows = await paymentsPage.getVisibleRows('Online');
    expect(combinedOnlineRows.length).toBeGreaterThan(0);
    for (const r of combinedOnlineRows) {
      expect(r.rawCells[8].toLowerCase()).toContain('donation');
      expect(r.paymentStatus.toLowerCase()).toBe('success');
      expect(r.rawCells[9].toLowerCase()).toContain('razorpay');
    }
    console.log('[ONLINE] ✓ Combined Drawer Accordion Filters (Donation + Success + RazorPay) verified.');

    // 5f. Combined Top Bar + Drawer Intersection + Email Export Download Modal Verification
    console.log('\n=== [ONLINE] 6. COMBINED FILTER INTERSECTION + DOWNLOAD LIST MODAL VERIFICATION ===');
    await paymentsPage.filterByPhone(rowWithPhone.mobileNumber);
    await paymentsPage.downloadFilteredPaymentsViaEmailModal();
    console.log('[ONLINE] ✓ Filtered Download List modal (empty/invalid email guard + valid email submit) verified.');

    // Final reset check
    await paymentsPage.resetAllFilters();
    expect(await paymentsPage.getTotalTransactionsCount()).toBe(baselineCount);
    expect(await paymentsPage.isDownloadEnabled()).toBeFalsy();
    console.log('[ONLINE] ✓ Full reset verified: count restored & Download disabled.');
  });

  test('TC_PAY_FLT_02: Offline Tab – Drawer Differences, Phone Search, DateRange, Approval Status, Cheque/DD Search, Amount>=, Payment Status/Mode Accordions, Clear All & CSV Download', async ({ page }) => {
    test.setTimeout(360000);

    const adminLogin = new AdminLoginPage(page);
    const paymentsPage = new AdminPaymentsPage(page);

    await adminLogin.loginAsAdmin('5111222999');
    await paymentsPage.navigateToPayments();
    await paymentsPage.switchTab('Offline');

    // -------------------------------------------------------------------------
    // 1. DEFAULT STATE & DOWNLOAD <= 5,00,000 LIMIT CHECK
    // -------------------------------------------------------------------------
    console.log('\n=== [OFFLINE] 1. DEFAULT COUNT & DOWNLOAD LIMIT CHECK ===');
    const offlineBaseline = await paymentsPage.getTotalTransactionsCount();
    expect(offlineBaseline).toBeGreaterThan(0);
    if (offlineBaseline <= 500000) {
      expect(await paymentsPage.isDownloadEnabled()).toBeTruthy();
      console.log(`[OFFLINE] ✓ Baseline count = ${offlineBaseline} (<= 5,00,000) | Download enabled.`);
    } else {
      expect(await paymentsPage.isDownloadEnabled()).toBeFalsy();
      console.log(`[OFFLINE] ✓ Baseline count = ${offlineBaseline} (> 5,00,000) | Download disabled.`);
    }

    // Capture dynamic sample rows from Offline Page 1
    const sampleOffline: ParsedPaymentRow[] = await paymentsPage.getVisibleRows('Offline');
    expect(sampleOffline.length).toBeGreaterThan(0);

    const offWithPhone = sampleOffline.find(r => /^\d{10}$/.test(r.mobileNumber)) || sampleOffline[0];
    const offWithMemberId = sampleOffline.find(r => /^\d{8,12}$/.test(r.membershipId)) || offWithPhone;
    const offWithCheque = sampleOffline.find(r => r.rawCells[5] && r.rawCells[5].trim().length > 2);

    console.log('[OFFLINE] Sample row data:', {
      phone: offWithPhone.mobileNumber,
      txnId: offWithPhone.transactionId,
      memberId: offWithMemberId.membershipId,
      chequeDd: offWithCheque?.rawCells[5] || 'N/A',
    });

    // -------------------------------------------------------------------------
    // 2. DRAWER CONTROLS VISIBILITY DIFF (OFFLINE VS ONLINE)
    // -------------------------------------------------------------------------
    console.log('\n=== [OFFLINE] 2. DRAWER CONTROLS VISIBILITY CHECK ===');
    const drawer = await paymentsPage.openFilterDrawer();
    await expect(drawer.locator('input[placeholder="Search by Membership ID"]')).toBeVisible();
    await expect(drawer.locator('input[placeholder="Search by Transaction ID"]')).toBeVisible();
    await expect(drawer.locator('input[placeholder="Search by Cheque/dd number"]')).toBeVisible();
    await expect(drawer.locator('input[placeholder="Search by Payment amount >="]')).toBeVisible();
    await expect(drawer.getByText(/^Payment Status$/i)).toBeVisible();
    await expect(drawer.getByText(/^Payment Mode$/i)).toBeVisible();

    // Online-only controls must be hidden in Offline drawer
    await expect(drawer.locator('input[placeholder="Search by Tracking ID"]')).toBeHidden();
    await expect(drawer.getByText(/^Payment Gateway$/i)).toBeHidden();
    await paymentsPage.closeFilterDrawer();
    console.log('[OFFLINE] ✓ Verified Offline-specific drawer controls (Cheque/DD No., Payment Mode) & Online-only controls hidden.');

    // -------------------------------------------------------------------------
    // 3. PHONE NUMBER, DATE RANGE & APPROVAL STATUS ON OFFLINE TAB
    // -------------------------------------------------------------------------
    console.log('\n=== [OFFLINE] 3. PHONE NUMBER, TRANSACTION DATE & APPROVAL STATUS ===');
    // Negative non-existent phone
    await paymentsPage.filterByPhone('9999900000');
    expect((await paymentsPage.getVisibleRows('Offline')).length).toBe(0);

    // Positive phone
    await paymentsPage.filterByPhone(offWithPhone.mobileNumber);
    const offPhoneRows = await paymentsPage.getVisibleRows('Offline');
    expect(offPhoneRows.length).toBeGreaterThan(0);
    for (const r of offPhoneRows) {
      expect(r.mobileNumber).toBe(offWithPhone.mobileNumber);
    }
    expect(await paymentsPage.isDownloadEnabled()).toBeTruthy();
    await paymentsPage.filterByPhone('');

    // Transaction Date shortcut
    await paymentsPage.selectTransactionDateShortcut('Last 7 Days');
    const offLast7 = await paymentsPage.getTotalTransactionsCount();
    expect(offLast7).toBeLessThanOrEqual(offlineBaseline);
    await paymentsPage.clearTransactionDate();

    // Approval Status dropdown across Approved / Pending / Rejected
    for (const status of ['Approved', 'Pending', 'Rejected'] as const) {
      await paymentsPage.filterByApprovalStatus(status);
      const rows = await paymentsPage.getVisibleRows('Offline');
      console.log(`[OFFLINE] Approval Status [${status}] returned ${rows.length} rows on page 1.`);
      for (const r of rows) {
        expect(r.approvalStatus.toLowerCase()).toBe(status.toLowerCase());
      }
    }
    await paymentsPage.filterByApprovalStatus('Clear');

    // -------------------------------------------------------------------------
    // 4. OFFLINE FILTER DRAWER: TXN ID, MEMBER ID, CHEQUE/DD, AMOUNT>=, STATUS & MODE
    // -------------------------------------------------------------------------
    console.log('\n=== [OFFLINE] 4. DRAWER TEXT INPUTS & RADIO ACCORDIONS ===');
    // 4a. Transaction ID exact match
    await paymentsPage.applyDrawerFilters({ transactionId: offWithPhone.transactionId });
    const offTxnRows = await paymentsPage.getVisibleRows('Offline');
    expect(offTxnRows.length).toBe(1);
    expect(offTxnRows[0].transactionId).toBe(offWithPhone.transactionId);
    await paymentsPage.clearAllDrawerFilters();

    // 4b. Membership ID
    if (offWithMemberId.membershipId) {
      await paymentsPage.applyDrawerFilters({ membershipId: offWithMemberId.membershipId });
      const offMemRows = await paymentsPage.getVisibleRows('Offline');
      expect(offMemRows.length).toBeGreaterThan(0);
      for (const r of offMemRows) {
        expect(r.membershipId).toBe(offWithMemberId.membershipId);
      }
      await paymentsPage.clearAllDrawerFilters();
    }

    // 4c. Cheque/DD Number search
    if (offWithCheque) {
      const chequeNo = offWithCheque.rawCells[5].trim();
      await paymentsPage.applyDrawerFilters({ chequeDdNumber: chequeNo });
      const chqRows = await paymentsPage.getVisibleRows('Offline');
      expect(chqRows.length).toBeGreaterThan(0);
      for (const r of chqRows) {
        expect(r.rawCells[5]).toContain(chequeNo);
      }
      console.log(`[OFFLINE] ✓ Search by Cheque/DD Number [${chequeNo}] returned ${chqRows.length} matching rows.`);
      await paymentsPage.clearAllDrawerFilters();
    }

    // 4d. Payment Amount >= 2000 + Non-matching high threshold edge case
    await paymentsPage.applyDrawerFilters({ amountGte: 2000 });
    const offAmtRows = await paymentsPage.getVisibleRows('Offline');
    expect(offAmtRows.length).toBeGreaterThan(0);
    for (const r of offAmtRows) {
      const amt = parseInt(r.paymentAmount.replace(/[^0-9]/g, ''), 10);
      expect(amt).toBeGreaterThanOrEqual(2000);
    }
    await paymentsPage.clearAllDrawerFilters();

    await paymentsPage.applyDrawerFilters({ amountGte: 99999999 });
    const offHighAmtRows = await paymentsPage.getVisibleRows('Offline');
    for (const r of offHighAmtRows) {
      const amt = parseInt(r.paymentAmount.replace(/[^0-9]/g, ''), 10);
      expect(amt).toBeGreaterThanOrEqual(99999999);
    }
    await paymentsPage.clearAllDrawerFilters();

    await paymentsPage.applyDrawerFilters({ transactionId: 'NONEXISTENT_OFFLINE_999' });
    expect((await paymentsPage.getVisibleRows('Offline')).length).toBe(0);
    await paymentsPage.clearAllDrawerFilters();

    // 4e. Payment Mode (Cheque) + Payment Status (Success)
    await paymentsPage.applyDrawerFilters({
      paymentStatus: 'Success',
      paymentMode: 'Cheque',
    });
    const modeRows = await paymentsPage.getVisibleRows('Offline');
    expect(modeRows.length).toBeGreaterThan(0);
    for (const r of modeRows) {
      expect(r.paymentStatus.toLowerCase()).toBe('success');
      expect(r.paymentMode.toLowerCase()).toContain('cheque');
    }
    console.log(`[OFFLINE] ✓ Combined Payment Status=Success + Payment Mode=Cheque verified across ${modeRows.length} rows.`);

    // -------------------------------------------------------------------------
    // 5. OFFLINE DOWNLOAD LIST MODAL VERIFICATION & FINAL RESET
    // -------------------------------------------------------------------------
    console.log('\n=== [OFFLINE] 5. OFFLINE DOWNLOAD LIST MODAL VERIFICATION & RESET ===');
    await paymentsPage.filterByApprovalStatus('Approved');
    await paymentsPage.downloadFilteredPaymentsViaEmailModal();
    console.log('[OFFLINE] ✓ Offline Download List modal verified.');

    await paymentsPage.resetAllFilters();
    expect(await paymentsPage.getTotalTransactionsCount()).toBe(offlineBaseline);
    if (offlineBaseline <= 500000) {
      expect(await paymentsPage.isDownloadEnabled()).toBeTruthy();
    } else {
      expect(await paymentsPage.isDownloadEnabled()).toBeFalsy();
    }
    console.log('[OFFLINE] ✓ All Offline filters reset cleanly & baseline restored.');
  });
});
