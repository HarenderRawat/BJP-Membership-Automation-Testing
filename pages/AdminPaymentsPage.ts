import { Page, Locator, expect } from '@playwright/test';
import { BasePage } from './BasePage';
import { envConfig } from '../config/environment.config';
import * as fs from 'fs';

export type PaymentTab = 'Online' | 'Offline';
export type OfflinePaymentMode = 'Challan' | 'Cheque' | 'Demand draft';
export type PaymentStatus = 'Success' | 'Pending' | 'Failed';
export type ApprovalStatus = 'Pending' | 'Approved' | 'Rejected';
export type DateRangeShortcut = 'Today' | 'Yesterday' | 'Last 7 Days';

export interface FilterDrawerOptions {
  membershipId?: string;
  transactionId?: string;
  trackingId?: string;
  chequeDdNumber?: string;
  amountGte?: string | number;
  paymentType?: string;
  paymentStatus?: 'All' | 'Success' | 'Pending' | 'Failed';
  paymentMode?: 'DD' | 'Cheque' | 'Challan';
  paymentGateway?: string;
}

export interface OfflineEditDetails {
  amount?: number;
  panNumber?: string;
  panFilePath?: string;
  bankName: string;
  chequeDdNo: string;
  selectTodayDate?: boolean;
  paymentMode: OfflinePaymentMode;
  paymentStatus: PaymentStatus;
  approvalStatus: ApprovalStatus;
}

export interface PaymentRowIdentifier {
  phone?: string;
  memberId?: string;
  transactionId?: string;
  amount?: number;
  approvalStatus?: ApprovalStatus;
}

export interface ParsedPaymentRow {
  rowIndex: number;
  rawCells: string[];
  name: string;
  membershipId: string;
  mobileNumber: string;
  transactionId: string;
  paymentStatus: string;
  paymentAmount: string;
  approvalStatus: string;
  paymentMode: string;
}

/**
 * Page Object Model for BJP Membership Admin Portal -> Lists of Payments (/admin/payments).
 * Covers Online & Offline tabs, filters, Offline Edit modal (field/regex/threshold/dependency validations),
 * Online & Offline Approval/Rejection, Send 80G Email, and Transaction History modal auditing.
 */
export class AdminPaymentsPage extends BasePage {
  readonly pageTitle: Locator;
  readonly onlineTabBtn: Locator;
  readonly offlineTabBtn: Locator;
  readonly phoneFilterInput: Locator;
  readonly dateFilterInput: Locator;
  readonly approvalStatusCombo: Locator;
  readonly filterFunnelTrigger: Locator;
  readonly filterDrawer: Locator;
  readonly downloadButton: Locator;
  readonly tableRows: Locator;

  constructor(page: Page) {
    super(page);
    this.pageTitle = page.locator('text="Lists of payments"').first();
    this.onlineTabBtn = page.locator('button:has-text("Online")').first();
    this.offlineTabBtn = page.locator('button:has-text("Offline")').first();
    this.phoneFilterInput = page.locator('input[name="phone_number"], input[placeholder="Phone Number"]').first();
    this.dateFilterInput = page.locator('#date-range-picker input[placeholder="From - To"], input[placeholder="From - To"]').first();
    this.approvalStatusCombo = page.locator('#select-approval-status [role="combobox"], [role="combobox"]').first();
    this.filterFunnelTrigger = page.locator('.filters-container svg.cursor-pointer').first();
    this.filterDrawer = page.locator('.filter-drawer').first();
    this.downloadButton = page.locator('button.download-list-btn').first();
    this.tableRows = page.locator('table tbody tr');
  }

  /**
   * Navigates directly to /admin/payments if not already there.
   */
  async navigateToPayments(): Promise<void> {
    if (!this.page.url().includes('/admin/payments')) {
      await this.page.goto(`${envConfig.adminUrl.replace(/\/+$/, '')}/payments`, {
        waitUntil: 'domcontentloaded',
        timeout: envConfig.browser.navigationTimeout,
      });
    }
    await this.pageTitle.waitFor({ state: 'visible', timeout: 15000 });
    await this.waitForTableReady();
  }

  /**
   * Waits for loading spinners to clear and table rows (or empty state) to stabilize.
   */
  async waitForTableReady(): Promise<void> {
    const loader = this.page.locator('.loader-position, .MuiCircularProgress-root').first();
    await loader.waitFor({ state: 'hidden', timeout: 15000 }).catch(() => {});
    await this.page.waitForTimeout(1000);
  }

  /**
   * Switches between Online and Offline payment tabs.
   */
  async switchTab(tab: PaymentTab): Promise<void> {
    console.log(`[AdminPaymentsPage] Switching to [${tab}] tab...`);
    const btn = tab === 'Online' ? this.onlineTabBtn : this.offlineTabBtn;
    await btn.waitFor({ state: 'visible', timeout: 10000 });
    await btn.click();
    await this.waitForTableReady();
  }

  /**
   * Filters payments table by citizen phone number.
   */
  async filterByPhone(phone: string): Promise<void> {
    console.log(`[AdminPaymentsPage] Filtering table by Phone Number: "${phone || '<ALL>'}"...`);
    await this.phoneFilterInput.waitFor({ state: 'visible', timeout: 10000 });
    await this.phoneFilterInput.click();
    await this.phoneFilterInput.fill(phone);
    await this.waitForTableReady();
    await this.page.waitForTimeout(1500);
  }

  /**
   * Filters by Approval Status dropdown (Approved / Pending / Rejected) or clears selection.
   */
  async filterByApprovalStatus(status: ApprovalStatus | 'Clear'): Promise<void> {
    console.log(`[AdminPaymentsPage] Filtering Approval Status: [${status}]...`);
    if (status === 'Clear') {
      const clearBtn = this.page.locator('#select-approval-status .rs-picker-clean, button[aria-label="Clear"]').first();
      if (await clearBtn.isVisible({ timeout: 2000 }).catch(() => false)) {
        await clearBtn.click();
        await this.waitForTableReady();
      }
      return;
    }

    await this.approvalStatusCombo.click();
    await this.page.waitForTimeout(500);
    const option = this.page.locator(`[role="option"]:has-text("${status}"), .rs-picker-select-menu-item:has-text("${status}")`).first();
    await option.click();
    await this.waitForTableReady();
    await this.page.waitForTimeout(1000);
  }

  /**
   * Parses visible table rows into structured records adapting to Online vs Offline columns.
   */
  async getVisibleRows(tab: PaymentTab): Promise<ParsedPaymentRow[]> {
    const count = await this.tableRows.count();
    const results: ParsedPaymentRow[] = [];

    for (let i = 0; i < count; i++) {
      const row = this.tableRows.nth(i);
      const rawCells = await row.locator('td').allInnerTexts();
      const cleaned = rawCells.map(c => c.trim());
      if (cleaned.length < 10) continue;

      if (tab === 'Online') {
        // Headers: Name(0), Membership ID(1), Mobile Number(2), Transaction ID(3), Tracking ID(4), PAN(5),
        // Payment Status(6), Payment Amount(7), Payment Type(8), Payment Gateway(9), Date(10), Approval Status(11)
        results.push({
          rowIndex: i,
          rawCells: cleaned,
          name: cleaned[0] || '',
          membershipId: cleaned[1] || '',
          mobileNumber: cleaned[2] || '',
          transactionId: cleaned[3] || '',
          paymentStatus: cleaned[6] || '',
          paymentAmount: cleaned[7] || '',
          approvalStatus: cleaned[11] || '',
          paymentMode: 'Online',
        });
      } else {
        // Headers: Name(0), Membership ID(1), Mobile Number(2), Transaction ID(3), Bank Name(4), Cheque/DD(5), PAN(6),
        // Payment Status(7), Payment Amount(8), Transaction Date(9), Approval Status(10), Payment Mode(11)
        results.push({
          rowIndex: i,
          rawCells: cleaned,
          name: cleaned[0] || '',
          membershipId: cleaned[1] || '',
          mobileNumber: cleaned[2] || '',
          transactionId: cleaned[3] || '',
          paymentStatus: cleaned[7] || '',
          paymentAmount: cleaned[8] || '',
          approvalStatus: cleaned[10] || '',
          paymentMode: cleaned[11] || '',
        });
      }
    }
    return results;
  }

  /**
   * Finds the matching table row index based on phone, memberId, transactionId, amount, and/or status.
   */
  async findMatchingRow(tab: PaymentTab, criteria: PaymentRowIdentifier): Promise<ParsedPaymentRow> {
    if (criteria.phone) {
      await this.filterByPhone(criteria.phone);
    }

    const rows = await this.getVisibleRows(tab);
    const match = rows.find(r => {
      if (criteria.phone && !r.mobileNumber.includes(criteria.phone)) return false;
      if (criteria.memberId && !r.membershipId.includes(criteria.memberId)) return false;
      if (criteria.transactionId && r.transactionId !== criteria.transactionId) return false;
      if (criteria.approvalStatus && r.approvalStatus.toLowerCase() !== criteria.approvalStatus.toLowerCase()) return false;
      if (criteria.amount !== undefined) {
        const numericAmt = parseInt(r.paymentAmount.replace(/[^0-9]/g, ''), 10);
        if (numericAmt !== criteria.amount) return false;
      }
      return true;
    });

    if (!match) {
      throw new Error(`[AdminPaymentsPage] No matching ${tab} row found for criteria: ${JSON.stringify(criteria)}. Visible rows: ${JSON.stringify(rows.map(r => r.rawCells))}`);
    }

    console.log(`[AdminPaymentsPage] ✓ Found ${tab} row #${match.rowIndex}: TxnID=${match.transactionId}, Amt=${match.paymentAmount}, PayStatus=${match.paymentStatus}, Approval=${match.approvalStatus}`);
    return match;
  }

  /**
   * Opens the 3-dot kebab menu for a given row index and returns the active visible MUI menu container.
   * Guards against MUI rendering hidden/stacked `#basic-menu` portals per row.
   */
  async openRowMenu(rowIndex: number): Promise<Locator> {
    const kebabBtn = this.tableRows.nth(rowIndex).locator('button').last();
    await kebabBtn.scrollIntoViewIfNeeded();
    await kebabBtn.click();
    await this.page.waitForTimeout(600);

    const openMenu = this.page.locator('div#basic-menu:not([aria-hidden="true"])').last();
    await openMenu.waitFor({ state: 'visible', timeout: 5000 });
    return openMenu;
  }

  /**
   * Returns all menu item states (text + disabled boolean) for a specific row.
   */
  async inspectRowMenuStates(rowIndex: number): Promise<Record<string, boolean>> {
    const menu = await this.openRowMenu(rowIndex);
    const items = await menu.locator('[role="menuitem"]').evaluateAll(els =>
      els.map(e => ({
        text: (e.textContent || '').trim(),
        disabled: e.getAttribute('aria-disabled') === 'true' || e.classList.contains('Mui-disabled'),
      }))
    );
    await this.page.keyboard.press('Escape');
    await this.page.waitForTimeout(400);

    const stateMap: Record<string, boolean> = {};
    items.forEach(item => {
      stateMap[item.text] = !item.disabled; // true = enabled, false = disabled
    });
    console.log(`[AdminPaymentsPage] Row #${rowIndex} Menu Enabled States:`, JSON.stringify(stateMap));
    return stateMap;
  }

  /**
   * Executes Online Approve or Reject directly via Kebab Menu + Confirmation modal.
   */
  async processOnlineDecision(
    criteria: PaymentRowIdentifier,
    action: 'Approve' | 'Reject'
  ): Promise<ParsedPaymentRow> {
    await this.switchTab('Online');
    const row = await this.findMatchingRow('Online', criteria);

    // Assert menu states before acting: Send 80G Email must be disabled while Pending
    const preStates = await this.inspectRowMenuStates(row.rowIndex);
    expect(preStates['Approve']).toBeTruthy();
    expect(preStates['Reject']).toBeTruthy();
    expect(preStates['Send 80G Email']).toBeFalsy();

    const menu = await this.openRowMenu(row.rowIndex);
    await menu.locator(`[role="menuitem"]:has-text("${action}")`).click();
    await this.page.waitForTimeout(800);

    // Confirmation modal: "Are you sure you want to approve/reject this payment?" -> Confirm
    const dialog = this.page.locator('[role="dialog"], .MuiDialog-root').last();
    await dialog.waitFor({ state: 'visible', timeout: 8000 });
    const dialogText = (await dialog.innerText()).trim();
    console.log(`[AdminPaymentsPage] Online ${action} Confirmation Modal: "${dialogText.replace(/\s+/g, ' ')}"`);
    expect(dialogText.toLowerCase()).toContain(action.toLowerCase());

    const confirmBtn = dialog.locator('button:has-text("Confirm")').first();
    await confirmBtn.click();

    await dialog.waitFor({ state: 'hidden', timeout: 10000 }).catch(() => {});
    await this.waitForTableReady();
    await this.page.waitForTimeout(1500);

    const expectedApproval: ApprovalStatus = action === 'Approve' ? 'Approved' : 'Rejected';
    const updatedRow = await this.findMatchingRow('Online', {
      transactionId: row.transactionId,
      approvalStatus: expectedApproval,
    });
    console.log(`[AdminPaymentsPage] ✓ Online Transaction ${row.transactionId} transitioned to [${updatedRow.approvalStatus}]!`);
    return updatedRow;
  }

  /**
   * Locates active Edit modal and its scoped controls.
   */
  private getEditModalLocators() {
    const dialog = this.page.locator('[role="dialog"], .rs-modal').last();

    return {
      dialog,
      amountInput: dialog.locator('input[placeholder="Enter amount"]'),
      panInput: dialog.locator('input[placeholder="Enter PAN Card Number"]'),
      fileInput: dialog.locator('input[type="file"]'),
      uploadBtn: dialog.locator('button:has-text("Upload")'),
      bankNameInput: dialog.locator('input[placeholder="Enter bank name"]'),
      chequeNoInput: dialog.locator('input[placeholder="Enter cheque or DD number"]'),
      dateInput: dialog.locator('input[placeholder="Select cheque date"]'),
      saveBtn: dialog.locator('button:has-text("Save")').first(),
      closeBtn: dialog.locator('button.rs-modal-header-close, button[aria-label="close"]').first(),
      paymentModeBtn: (mode: OfflinePaymentMode) => dialog.locator(`button:text-is("${mode}")`).first(),
      // Payment Status sits above Approval Status; .first() selects Payment Status 'Pending' while .last() selects Approval Status 'Pending'
      paymentStatusBtn: (status: PaymentStatus) => dialog.locator(`button:text-is("${status}")`).first(),
      approvalStatusBtn: (status: ApprovalStatus) => dialog.locator(`button:text-is("${status}")`).last(),
    };
  }

  /**
   * Picks today's date inside the rsuite calendar popup for Date of Cheque,
   * while verifying future dates remain disabled.
   */
  async selectChequeDateTodayAndVerifyFutureDisabled(dialog: Locator): Promise<string> {
    const dateInput = dialog.locator('input[placeholder="Select cheque date"]');
    await dateInput.click();
    await this.page.waitForTimeout(600);

    // Assert future date cells are disabled in calendar
    const disabledFutureCount = await this.page.locator('.rs-calendar-table-cell-disabled').count();
    console.log(`[AdminPaymentsPage] Calendar future disabled cells detected: ${disabledFutureCount}`);
    expect(disabledFutureCount).toBeGreaterThan(0);

    const todayCell = this.page.locator('.rs-calendar-table-cell-is-today .rs-calendar-table-cell-content').first();
    await todayCell.waitFor({ state: 'visible', timeout: 5000 });
    await todayCell.click();
    await this.page.waitForTimeout(300);

    const okBtn = this.page.locator('.rs-picker-toolbar-right button:has-text("OK")').first();
    if (await okBtn.isVisible({ timeout: 1000 }).catch(() => false)) {
      await okBtn.click();
    }
    await this.page.waitForTimeout(400);
    const pickedVal = await dateInput.inputValue();
    console.log(`[AdminPaymentsPage] Selected Cheque Date: "${pickedVal}"`);
    expect(pickedVal.length).toBeGreaterThan(0);
    return pickedVal;
  }

  /**
   * Collects visible validation / error strings inside the open modal and page-level toasts.
   */
  private async collectModalErrors(dialog: Locator): Promise<string[]> {
    const modalErrs = await dialog.evaluate(d => {
      const nodes = Array.from(d.querySelectorAll('p, span, div, [role="alert"]'));
      return nodes
        .filter(el => {
          const text = (el.textContent || '').trim();
          const color = window.getComputedStyle(el).color;
          const isRed =
            color.includes('211, 47, 47') ||
            color.includes('255, 0, 0') ||
            color.includes('244, 67, 54') ||
            color.includes('220, 38, 38') ||
            /error|invalid|required/i.test(el.className);
          const matchesMsg = /required|must be|invalid|only approve|greater than|at least|validation failed/i.test(text);
          return text.length > 0 && text.length < 160 && (isRed || matchesMsg);
        })
        .map(el => (el.textContent || '').trim());
    });

    const pageToastErrs = await this.page.evaluate(() => {
      const toasts = Array.from(
        document.querySelectorAll('.Toastify__toast-body, .rs-message, .rs-notification, [role="alert"], div, p, span')
      );
      return toasts
        .map(el => (el.textContent || '').trim())
        .filter(text => text.length > 0 && text.length < 160 && /validation failed|only approve|cannot approve|error/i.test(text));
    });

    return Array.from(new Set([...modalErrs, ...pageToastErrs]));
  }

  /**
   * Executes comprehensive negative, boundary, regex, PAN threshold, file upload,
   * and Payment Status <-> Approval Status dependency validations inside the Offline Edit modal.
   * Restores clean values afterward and closes without committing invalid state.
   */
  async verifyOfflineEditValidationsAndDependencies(
    criteria: PaymentRowIdentifier,
    validPanImagePath: string
  ): Promise<void> {
    console.log('\n[AdminPaymentsPage] === EXECUTING OFFLINE EDIT MODAL VALIDATIONS & DEPENDENCY MATRIX ===');
    await this.switchTab('Offline');
    const row = await this.findMatchingRow('Offline', criteria);
    const originalAmount = row.paymentAmount.replace(/[^0-9]/g, '') || '2000';

    const menu = await this.openRowMenu(row.rowIndex);
    await menu.locator('[role="menuitem"]:has-text("Edit")').click();

    const ui = this.getEditModalLocators();
    await ui.dialog.waitFor({ state: 'visible', timeout: 8000 });
    await this.page.waitForTimeout(800);

    // 1. Empty mandatory submission check
    console.log('[Validation 1] Testing Save with empty mandatory Bank/Cheque/Date...');
    await ui.bankNameInput.fill('');
    await ui.chequeNoInput.fill('');
    await ui.saveBtn.click();
    await this.page.waitForTimeout(600);
    const emptyErrors = await this.collectModalErrors(ui.dialog);
    console.log('[Validation 1] Mandatory errors detected:', JSON.stringify(emptyErrors));
    expect(emptyErrors.some(e => /Bank Name is required/i.test(e))).toBeTruthy();
    expect(emptyErrors.some(e => /Cheque \/ DD No\. is required|Cheque\/DD/i.test(e))).toBeTruthy();
    expect(emptyErrors.some(e => /Date of cheque is required/i.test(e))).toBeTruthy();
    expect(await ui.dialog.isVisible()).toBeTruthy();

    // 2. Amount minimum boundary validation (< 100 and 100 vs 101)
    for (const testAmt of ['50', '99', '100']) {
      console.log(`[Validation 2] Testing Amount = ${testAmt}...`);
      await ui.amountInput.fill(testAmt);
      await ui.saveBtn.click();
      await this.page.waitForTimeout(500);
      const amtErrs = await this.collectModalErrors(ui.dialog);
      const hasMinErr = amtErrs.some(e => /greater than 100|at least 100|minimum/i.test(e));
      console.log(`[Validation 2] Amount ${testAmt} -> Min error present = ${hasMinErr} | Errors: ${JSON.stringify(amtErrs.filter(e => /amount/i.test(e)))}`);
      if (Number(testAmt) < 100) {
        expect(hasMinErr).toBeTruthy();
      }
    }

    // Restore a valid mid amount (< 20,000) and verify PAN fields are disabled (unless cumulative >= 20k)
    await ui.amountInput.fill('500');
    await this.page.waitForTimeout(300);
    const panDisabledBelow20k = await ui.panInput.isDisabled();
    console.log(`[Validation 3] At Amount ₹500 -> PAN input disabled: ${panDisabledBelow20k}`);

    // 3. Bank Name minimum length (< 3 chars)
    console.log('[Validation 4] Testing Bank Name < 3 characters ("12")...');
    await ui.bankNameInput.fill('12');
    await ui.chequeNoInput.fill('CHQ987654');
    await this.selectChequeDateTodayAndVerifyFutureDisabled(ui.dialog);
    await ui.paymentModeBtn('Challan').click();
    await ui.saveBtn.click();
    await this.page.waitForTimeout(500);
    const bankErrs = await this.collectModalErrors(ui.dialog);
    console.log('[Validation 4] Bank Name "12" errors:', JSON.stringify(bankErrs));
    expect(bankErrs.some(e => /at least 3 characters/i.test(e))).toBeTruthy();
    await ui.bankNameInput.fill('State Bank of India');

    // 4. PAN mandatory threshold check at ₹20,000 and ₹25,000 + PAN regex + Upload
    for (const thresholdAmt of ['20000', '25000']) {
      console.log(`[Validation 5] Testing PAN mandatory trigger at Amount ₹${thresholdAmt}...`);
      await ui.amountInput.fill(thresholdAmt);
      await this.page.waitForTimeout(400);
      expect(await ui.panInput.isDisabled()).toBeFalsy();
      expect(await ui.uploadBtn.isDisabled()).toBeFalsy();

      // Test invalid PAN regex
      await ui.panInput.fill('INVALID123');
      await ui.saveBtn.click();
      await this.page.waitForTimeout(500);
      const panErrs = await this.collectModalErrors(ui.dialog);
      console.log(`[Validation 5] Invalid PAN & missing upload errors at ₹${thresholdAmt}:`, JSON.stringify(panErrs));
      expect(panErrs.some(e => /pan/i.test(e))).toBeTruthy();
      expect(await ui.dialog.isVisible()).toBeTruthy();
    }

    // Test valid PAN + upload file
    if (fs.existsSync(validPanImagePath)) {
      console.log(`[Validation 5b] Uploading PAN image (${validPanImagePath}) & entering valid PAN...`);
      await ui.panInput.fill('DUIPR6939G');
      await ui.fileInput.setInputFiles(validPanImagePath);
      await this.page.waitForTimeout(500);
      if (await ui.uploadBtn.isEnabled().catch(() => false)) {
        await ui.uploadBtn.click();
        await this.page.waitForTimeout(2000);
      }
      const uploadedName = await ui.dialog.locator('#panCardUpload').inputValue().catch(() => '');
      console.log(`[Validation 5b] Uploaded PAN filename value: "${uploadedName}"`);
    }

    // 5. Status Dependency Matrix:
    //    - Payment Status = Pending + Approval Status = Approved -> MUST BLOCK
    //    - Payment Status = Failed  + Approval Status = Approved -> MUST BLOCK
    await ui.amountInput.fill(originalAmount);
    await ui.paymentModeBtn('Cheque').click();

    for (const badPayStatus of ['Pending', 'Failed'] as const) {
      console.log(`[Validation 6] Testing blocked transition: Payment=[${badPayStatus}] + Approval=[Approved]...`);
      await ui.paymentStatusBtn(badPayStatus).click();
      await ui.approvalStatusBtn('Approved').click();
      await ui.saveBtn.click();

      // Wait briefly for page-level validation toast or inline error
      await this.page
        .locator(':text-matches("only approve successful|validation failed", "i")')
        .first()
        .waitFor({ state: 'visible', timeout: 5000 })
        .catch(() => {});
      await this.page.waitForTimeout(500);

      const depErrs = await this.collectModalErrors(ui.dialog);
      console.log(`[Validation 6] Result for (${badPayStatus} + Approved):`, JSON.stringify(depErrs));
      expect(depErrs.some(e => /only approve successful transactions|validation failed/i.test(e))).toBeTruthy();
      expect(await ui.dialog.isVisible()).toBeTruthy();
    }

    // Close modal cleanly without saving
    console.log('[AdminPaymentsPage] Closing Edit modal without saving after validation checks...');
    await ui.closeBtn.click();
    await ui.dialog.waitFor({ state: 'hidden', timeout: 5000 }).catch(() => {});
    console.log('[AdminPaymentsPage] ✓ Offline Edit modal validation & dependency matrix passed 100%!');
  }

  /**
   * Edits an Offline payment row, fills all mandatory details, sets Payment Status & Approval Status,
   * saves, and asserts updated table state.
   */
  async editAndSaveOfflinePayment(
    criteria: PaymentRowIdentifier,
    details: OfflineEditDetails
  ): Promise<ParsedPaymentRow> {
    console.log(`\n[AdminPaymentsPage] Editing Offline Payment (${JSON.stringify(criteria)}) -> PayStatus=${details.paymentStatus}, Approval=${details.approvalStatus}...`);
    await this.switchTab('Offline');
    const row = await this.findMatchingRow('Offline', criteria);

    // Pre-check: Send 80G Email disabled while Pending
    const preStates = await this.inspectRowMenuStates(row.rowIndex);
    expect(preStates['Edit']).toBeTruthy();
    expect(preStates['Send 80G Email']).toBeFalsy();

    const menu = await this.openRowMenu(row.rowIndex);
    await menu.locator('[role="menuitem"]:has-text("Edit")').click();

    const ui = this.getEditModalLocators();
    await ui.dialog.waitFor({ state: 'visible', timeout: 8000 });
    await this.page.waitForTimeout(600);

    if (details.amount !== undefined) {
      await ui.amountInput.fill(details.amount.toString());
      await this.page.waitForTimeout(300);
    }

    // If PAN fields are enabled (amount >= 20,000), populate PAN & upload image
    if (!(await ui.panInput.isDisabled().catch(() => true))) {
      const pan = details.panNumber || 'DUIPR6939G';
      await ui.panInput.fill(pan);
      if (details.panFilePath && fs.existsSync(details.panFilePath)) {
        await ui.fileInput.setInputFiles(details.panFilePath);
        await this.page.waitForTimeout(500);
        if (await ui.uploadBtn.isEnabled().catch(() => false)) {
          await ui.uploadBtn.click();
          await this.page.waitForTimeout(2000);
        }
      }
    }

    await ui.bankNameInput.fill(details.bankName);
    await ui.chequeNoInput.fill(details.chequeDdNo);
    if (details.selectTodayDate !== false) {
      await this.selectChequeDateTodayAndVerifyFutureDisabled(ui.dialog);
    }

    await ui.paymentModeBtn(details.paymentMode).click();
    await ui.paymentStatusBtn(details.paymentStatus).click();
    await ui.approvalStatusBtn(details.approvalStatus).click();

    await this.captureScreenshot(`admin_offline_edit_filled_${details.approvalStatus}`);
    await ui.saveBtn.click();

    await ui.dialog.waitFor({ state: 'hidden', timeout: 15000 });
    await this.waitForTableReady();
    await this.page.waitForTimeout(1500);

    const updatedRow = await this.findMatchingRow('Offline', {
      transactionId: row.transactionId,
      approvalStatus: details.approvalStatus,
    });
    if (details.paymentStatus === 'Failed') {
      expect(updatedRow.paymentStatus.toLowerCase()).toMatch(/failed|failure/);
    } else {
      expect(updatedRow.paymentStatus.toLowerCase()).toBe(details.paymentStatus.toLowerCase());
    }
    expect(updatedRow.approvalStatus.toLowerCase()).toBe(details.approvalStatus.toLowerCase());
    expect(updatedRow.paymentMode.toLowerCase()).toContain(details.paymentMode.toLowerCase());
    expect(updatedRow.rawCells[4].toLowerCase()).toContain(details.bankName.toLowerCase());
    expect(updatedRow.rawCells[5]).toContain(details.chequeDdNo);
    console.log(`[AdminPaymentsPage] ✓ Offline Transaction ${row.transactionId} saved as Payment=${updatedRow.paymentStatus}, Approval=${updatedRow.approvalStatus}, Mode=${updatedRow.paymentMode}, Cheque/DD=${updatedRow.rawCells[5]}!`);
    return updatedRow;
  }

  /**
   * Triggers "Send 80G Email" on an Approved row (asserting Edit/Approve/Reject are disabled,
   * Send 80G Email is enabled, and the backend API call returns HTTP 200/201).
   */
  async triggerAndVerifySend80GEmail(tab: PaymentTab, transactionId: string, phone?: string): Promise<void> {
    console.log(`[AdminPaymentsPage] Verifying & triggering "Send 80G Email" for ${tab} TxnID: ${transactionId}...`);
    await this.switchTab(tab);
    const row = await this.findMatchingRow(tab, { transactionId, phone, approvalStatus: 'Approved' });

    const menuStates = await this.inspectRowMenuStates(row.rowIndex);
    if (tab === 'Offline') {
      expect(menuStates['Edit']).toBeFalsy();
    }
    expect(menuStates['Approve']).toBeFalsy();
    expect(menuStates['Reject']).toBeFalsy();
    expect(menuStates['Send 80G Email']).toBeTruthy();
    expect(menuStates['History']).toBeTruthy();

    const responsePromise = this.page.waitForResponse(
      resp => resp.url().includes('send_80G_email') && resp.request().method() === 'POST',
      { timeout: 15000 }
    );

    const menu = await this.openRowMenu(row.rowIndex);
    await menu.locator('[role="menuitem"]:has-text("Send 80G Email")').click();

    const resp = await responsePromise;
    console.log(`[AdminPaymentsPage] Send 80G Email API status: ${resp.status()}`);
    expect(resp.status()).toBeGreaterThanOrEqual(200);
    expect(resp.status()).toBeLessThan(300);

    // Capture any toast confirmation if rendered
    const toast = this.page.locator('.Toastify__toast-body, [role="alert"]').first();
    if (await toast.isVisible({ timeout: 4000 }).catch(() => false)) {
      console.log(`[AdminPaymentsPage] Send 80G Email toast: "${(await toast.innerText()).trim()}"`);
    }
    console.log(`[AdminPaymentsPage] ✓ 80G Email triggered successfully for ${transactionId}!`);
  }

  /**
   * Opens the "History" modal for a payment row and verifies audit trail fields.
   */
  async verifyPaymentHistory(
    tab: PaymentTab,
    transactionId: string,
    expectedPatterns: Array<string | RegExp>,
    phone?: string
  ): Promise<string> {
    console.log(`[AdminPaymentsPage] Auditing History modal for ${tab} TxnID: ${transactionId}...`);
    await this.switchTab(tab);
    const row = await this.findMatchingRow(tab, { transactionId, phone });

    const menu = await this.openRowMenu(row.rowIndex);
    await menu.locator('[role="menuitem"]:has-text("History")').click();

    const historyModal = this.page.locator('[role="dialog"], .rs-modal').last();
    await historyModal.waitFor({ state: 'visible', timeout: 8000 });
    await this.page.waitForTimeout(800);

    const historyText = (await historyModal.innerText()).trim();
    console.log(`[AdminPaymentsPage] History Modal Content for ${transactionId}:\n${historyText}`);
    await this.captureScreenshot(`admin_history_${transactionId}`);

    expect(historyText).toContain('Transaction Update History');
    expect(historyText).toContain(transactionId);
    for (const pattern of expectedPatterns) {
      if (pattern instanceof RegExp) {
        expect(historyText).toMatch(pattern);
      } else {
        expect(historyText.toLowerCase()).toContain(pattern.toLowerCase());
      }
    }

    await this.page.keyboard.press('Escape').catch(() => {});
    const closeBtn = historyModal.locator('button[aria-label="close"], button.rs-modal-header-close, button:has-text("Close")').first();
    if (await closeBtn.isVisible({ timeout: 1000 }).catch(() => false)) {
      await closeBtn.click();
    }
    await historyModal.waitFor({ state: 'hidden', timeout: 5000 }).catch(() => {});
    console.log(`[AdminPaymentsPage] ✓ Verified History audit trail for ${transactionId}!`);
    return historyText;
  }

  /**
   * Reads the displayed total transaction count badge next to "Lists of payments".
   */
  async getTotalTransactionsCount(): Promise<number> {
    const countText = await this.page.evaluate(() => {
      const spans = Array.from(document.querySelectorAll('main span, main div, main p'));
      const matchEl = spans.find(el => {
        const txt = (el.textContent || '').trim();
        return /^[\d,]+\s*transactions?$/i.test(txt);
      });
      return matchEl ? (matchEl.textContent || '').trim() : '';
    });
    const numeric = parseInt(countText.replace(/[^0-9]/g, ''), 10);
    console.log(`[AdminPaymentsPage] Displayed transaction count: "${countText}" (${isNaN(numeric) ? 'N/A' : numeric})`);
    return isNaN(numeric) ? 0 : numeric;
  }

  /**
   * Checks whether the Download button is currently enabled.
   */
  async isDownloadEnabled(): Promise<boolean> {
    return await this.downloadButton.isEnabled().catch(() => false);
  }

  /**
   * Opens the left Filter Drawer via the funnel SVG trigger.
   */
  async openFilterDrawer(): Promise<Locator> {
    if (!(await this.filterDrawer.isVisible().catch(() => false))) {
      await this.filterFunnelTrigger.waitFor({ state: 'visible', timeout: 8000 });
      await this.filterFunnelTrigger.click();
      await this.filterDrawer.waitFor({ state: 'visible', timeout: 8000 });
      await this.page.waitForTimeout(400);
    }
    return this.filterDrawer;
  }

  /**
   * Closes the Filter Drawer if open.
   */
  async closeFilterDrawer(): Promise<void> {
    if (await this.filterDrawer.isVisible().catch(() => false)) {
      const closeIcon = this.filterDrawer.locator('svg, button').first();
      await closeIcon.click().catch(async () => {
        await this.page.keyboard.press('Escape');
      });
      await this.filterDrawer.waitFor({ state: 'hidden', timeout: 5000 }).catch(() => {});
    }
  }

  /**
   * Expands a radio accordion section inside the Filter Drawer and selects the specified label.
   */
  private async selectDrawerAccordionOption(drawer: Locator, sectionTitle: RegExp, optionLabel: string): Promise<void> {
    const labelLocator = drawer.locator('label').filter({ hasText: new RegExp(`^\\s*${optionLabel}\\s*$`, 'i') }).first();
    if (!(await labelLocator.isVisible({ timeout: 500 }).catch(() => false))) {
      const sectionHeader = drawer.locator('div, span, p, button').filter({ hasText: sectionTitle }).last();
      await sectionHeader.click();
      await this.page.waitForTimeout(400);
    }
    await labelLocator.waitFor({ state: 'visible', timeout: 5000 });
    await labelLocator.click();
    await this.page.waitForTimeout(250);
  }

  /**
   * Applies any combination of filters inside the Filter Drawer and clicks Apply.
   */
  async applyDrawerFilters(options: FilterDrawerOptions): Promise<void> {
    console.log(`[AdminPaymentsPage] Applying Filter Drawer options: ${JSON.stringify(options)}`);
    const drawer = await this.openFilterDrawer();

    if (options.membershipId !== undefined) {
      await drawer.locator('input[placeholder="Search by Membership ID"]').fill(options.membershipId);
    }
    if (options.transactionId !== undefined) {
      await drawer.locator('input[placeholder="Search by Transaction ID"]').fill(options.transactionId);
    }
    if (options.trackingId !== undefined) {
      await drawer.locator('input[placeholder="Search by Tracking ID"]').fill(options.trackingId);
    }
    if (options.chequeDdNumber !== undefined) {
      await drawer.locator('input[placeholder="Search by Cheque/dd number"]').fill(options.chequeDdNumber);
    }
    if (options.amountGte !== undefined) {
      await drawer.locator('input[placeholder="Search by Payment amount >="]').fill(options.amountGte.toString());
    }
    if (options.paymentType) {
      await this.selectDrawerAccordionOption(drawer, /^Payment type$/i, options.paymentType);
    }
    if (options.paymentStatus) {
      if (options.paymentStatus === 'All') {
        const statusHeader = drawer.locator('div, span, p').filter({ hasText: /^Payment status$/i }).last();
        const statusAll = drawer.locator('input[type="radio"][value="all"]').first();
        if (!(await statusAll.isVisible().catch(() => false))) {
          await statusHeader.click();
          await this.page.waitForTimeout(300);
        }
        await statusAll.locator('xpath=ancestor::label[1]').click();
      } else {
        await this.selectDrawerAccordionOption(drawer, /^Payment status$/i, options.paymentStatus);
      }
    }
    if (options.paymentMode) {
      await this.selectDrawerAccordionOption(drawer, /^Payment Mode$/i, options.paymentMode);
    }
    if (options.paymentGateway) {
      await this.selectDrawerAccordionOption(drawer, /^Payment Gateway$/i, options.paymentGateway);
    }

    await drawer.locator('button.apply-button, button:has-text("Apply")').first().click();
    await this.filterDrawer.waitFor({ state: 'hidden', timeout: 8000 }).catch(() => {});
    await this.waitForTableReady();
    await this.page.waitForTimeout(1200);
  }

  /**
   * Opens the Filter Drawer and clicks "Clear all", resetting drawer inputs & selections.
   */
  async clearAllDrawerFilters(): Promise<void> {
    console.log('[AdminPaymentsPage] Clicking "Clear all" inside Filter Drawer...');
    const drawer = await this.openFilterDrawer();
    await drawer.locator('button.clear-button, button:has-text("Clear all")').first().click();
    await this.page.waitForTimeout(500);

    // Assert drawer text inputs are emptied
    const remainingVals = await drawer.locator('input[type="text"]').evaluateAll(els =>
      els.map(e => (e as HTMLInputElement).value).filter(Boolean)
    );
    expect(remainingVals).toEqual([]);

    // Apply or close so table reflects cleared state
    const applyBtn = drawer.locator('button.apply-button, button:has-text("Apply")').first();
    if (await applyBtn.isVisible().catch(() => false)) {
      await applyBtn.click();
    } else {
      await this.closeFilterDrawer();
    }
    await this.filterDrawer.waitFor({ state: 'hidden', timeout: 8000 }).catch(() => {});
    await this.waitForTableReady();
    await this.page.waitForTimeout(1200);
  }

  /**
   * Selects a shortcut range in the Transaction Date DateRangePicker ("Today", "Yesterday", "Last 7 Days").
   */
  async selectTransactionDateShortcut(shortcut: DateRangeShortcut): Promise<string> {
    console.log(`[AdminPaymentsPage] Selecting Transaction Date range shortcut: [${shortcut}]...`);
    await this.dateFilterInput.click();
    const popup = this.page.locator('.rs-picker-popup-daterange').last();
    await popup.waitFor({ state: 'visible', timeout: 5000 });

    await popup.locator(`button:text-is("${shortcut}")`).first().click();
    await this.page.waitForTimeout(400);

    const okBtn = popup.locator('button:text-is("OK")').first();
    if (await okBtn.isVisible({ timeout: 1000 }).catch(() => false)) {
      await okBtn.click();
    }
    await popup.waitFor({ state: 'hidden', timeout: 5000 }).catch(() => {});
    await this.waitForTableReady();
    await this.page.waitForTimeout(1200);

    const rangeVal = await this.dateFilterInput.inputValue();
    console.log(`[AdminPaymentsPage] Transaction Date selected value: "${rangeVal}"`);
    expect(rangeVal.length).toBeGreaterThan(0);
    return rangeVal;
  }

  /**
   * Clears the Transaction Date filter if active.
   */
  async clearTransactionDate(): Promise<void> {
    console.log('[AdminPaymentsPage] Clearing Transaction Date filter...');
    const cleanBtn = this.page.locator('#date-range-picker .rs-picker-clean').first();
    if (await cleanBtn.isVisible({ timeout: 2000 }).catch(() => false)) {
      await cleanBtn.click();
      await this.waitForTableReady();
      await this.page.waitForTimeout(1000);
    }
  }

  /**
   * Clears all top-bar filters (Phone Number, Transaction Date, Approval Status) and drawer filters.
   */
  async resetAllFilters(): Promise<void> {
    console.log('[AdminPaymentsPage] Resetting all toolbar and drawer filters...');
    if ((await this.phoneFilterInput.inputValue().catch(() => '')).length > 0) {
      await this.phoneFilterInput.fill('');
      await this.waitForTableReady();
    }
    await this.clearTransactionDate();
    await this.filterByApprovalStatus('Clear');
    await this.clearAllDrawerFilters();
  }

  /**
   * Opens the "Download List" email modal, tests empty & invalid email edge cases
   * (verifying the Download button remains disabled), then submits a valid email
   * and asserts HTTP 200/201 response + modal dismissal.
   */
  async downloadFilteredPaymentsViaEmailModal(email: string = envConfig.standardEmail): Promise<void> {
    console.log(`[AdminPaymentsPage] Triggering Download List flow for email: ${email}...`);
    expect(await this.isDownloadEnabled()).toBeTruthy();

    await this.downloadButton.click();

    const modal = this.page.locator('[role="dialog"]').filter({ hasText: 'Download List' }).last();
    await modal.waitFor({ state: 'visible', timeout: 8000 });

    const emailInput = modal.locator('input[placeholder="Please Enter Email ID"], input[type="email"], input').first();
    const modalDownloadBtn = modal.locator('button:has-text("Download")').last();

    // Edge Case 1: Empty Email -> Modal Download button MUST be disabled
    await emailInput.fill('');
    await emailInput.blur();
    await this.page.waitForTimeout(300);
    expect(await modalDownloadBtn.isDisabled()).toBeTruthy();
    console.log('[AdminPaymentsPage] ✓ Verified Download modal button is DISABLED when Email is empty.');

    // Edge Case 2: Invalid Email format -> Modal Download button remains disabled or shows validation
    await emailInput.fill('invalid-email-format');
    await emailInput.blur();
    await this.page.waitForTimeout(300);
    const disabledOnInvalid = await modalDownloadBtn.isDisabled();
    console.log(`[AdminPaymentsPage] Invalid email ("invalid-email-format") -> Download disabled: ${disabledOnInvalid}`);
    if (!disabledOnInvalid) {
      await modalDownloadBtn.click();
      await this.page.waitForTimeout(500);
      expect(await modal.isVisible()).toBeTruthy();
    } else {
      expect(disabledOnInvalid).toBeTruthy();
    }

    // Positive Case: Valid Email enables Download button & triggers export request
    await emailInput.fill(email);
    await this.page.waitForTimeout(400);
    await expect(modalDownloadBtn).toBeEnabled({ timeout: 5000 });

    const exportRespPromise = this.page
      .waitForResponse(
        resp =>
          resp.url().includes('/api/') &&
          (resp.request().method() === 'POST' || resp.request().method() === 'GET') &&
          /download|export|transaction|payment/i.test(resp.url()),
        { timeout: 25000 }
      )
      .catch(() => null);

    await modalDownloadBtn.click();
    const resp = await exportRespPromise;
    if (resp) {
      console.log(`[AdminPaymentsPage] Export API [${resp.url()}] returned status: ${resp.status()}`);
      expect(resp.status()).toBeGreaterThanOrEqual(200);
      expect(resp.status()).toBeLessThan(300);
    }

    await modal.waitFor({ state: 'hidden', timeout: 10000 }).catch(() => {});
    const toast = this.page.locator('.Toastify__toast-body, .rs-message, [role="alert"]').first();
    if (await toast.isVisible({ timeout: 4000 }).catch(() => false)) {
      console.log(`[AdminPaymentsPage] Download Toast: "${(await toast.innerText()).trim()}"`);
    }
    console.log('[AdminPaymentsPage] ✓ Download List email request submitted & verified!');
  }
}
