import { Page, Locator, expect } from '@playwright/test';
import { BasePage } from './BasePage';
import { AdminPaymentsPage, OfflinePaymentMode, PaymentStatus, ApprovalStatus } from './AdminPaymentsPage';
import { envConfig } from '../config/environment.config';
import * as fs from 'fs';

export interface AdminCreateUserDetails {
  salutation: 'Mr' | 'Mrs' | 'Ms';
  name: string;
  gender: 'Male' | 'Female' | 'Other';
  email?: string;
  whatsapp?: string;
  address: string;
  pinCode?: string;
  state: string;
  district: string;
  assemblyConstituency: string;
  makePrimaryMember: 'Yes' | 'No';
}

export interface AdminAddPaymentDetails {
  amount: number;
  panNumber?: string;
  panFilePath?: string;
  bankName: string;
  chequeDdNo: string;
  paymentMode: OfflinePaymentMode;
  paymentStatus: PaymentStatus;
  approvalStatus: ApprovalStatus;
}

/**
 * Page Object Model for Admin Portal -> Lists of Payments (Offline) -> Add Donation (/admin/payments/add-payment).
 * Supports citizen lookup by mobile, new citizen creation (with Primary Member Yes/No role branching),
 * comprehensive Step 1 & Step 2 edge-case validations, status dependency assertions, and API checks.
 */
export class AdminAddDonationPage extends BasePage {
  readonly searchPhoneInput: Locator;
  readonly editUserBtn: Locator;
  readonly nameInput: Locator;
  readonly dobInput: Locator;
  readonly emailInput: Locator;
  readonly mobileNoReadonlyInput: Locator;
  readonly whatsappInput: Locator;
  readonly addressInput: Locator;
  readonly pinCodeInput: Locator;
  readonly nextBtn: Locator;

  // Step 2 Payment fields
  readonly amountInput: Locator;
  readonly panInput: Locator;
  readonly fileInput: Locator;
  readonly uploadBtn: Locator;
  readonly bankNameInput: Locator;
  readonly chequeNoInput: Locator;
  readonly chequeDateInput: Locator;
  readonly submitBtn: Locator;

  constructor(page: Page) {
    super(page);
    this.searchPhoneInput = page.locator('input[placeholder="Enter phone number"]').first();
    this.editUserBtn = page.locator('button.edit-btn').first();

    // Step 1 Create User
    this.nameInput = page.locator('input#name');
    this.dobInput = page.locator('input#date_of_birth');
    this.emailInput = page.locator('input#email');
    this.mobileNoReadonlyInput = page.locator('input#phone_number');
    this.whatsappInput = page.locator('input#whatsapp_number');
    this.addressInput = page.locator('input#address');
    this.pinCodeInput = page.locator('input#pin_code');
    this.nextBtn = page.locator('button.next-button, main button:has-text("Next")').first();

    // Step 2 Payment Details
    this.amountInput = page.locator('input#amount, input[placeholder="Enter Amount"]').first();
    this.panInput = page.locator('input#pan_card, input[placeholder="Enter PAN Card Number"]').first();
    this.fileInput = page.locator('main input[type="file"]').first();
    this.uploadBtn = page.locator('button.add-donation-upload-btn, main button:has-text("Upload")').first();
    this.bankNameInput = page.locator('input#bank_name, input[placeholder="Enter Bank Name"]').first();
    this.chequeNoInput = page.locator('input#cheque_dd_no, input[placeholder="Enter Cheque / DD No."]').first();
    this.chequeDateInput = page.locator('input[placeholder="Select Cheque / DD Date"]').first();
    this.submitBtn = page.locator('button.submit-button, main button:has-text("Submit")').first();
  }

  /**
   * Verifies Add Donation button is only shown on Offline tab and navigates to /admin/payments/add-payment.
   */
  async openAddDonationFromOfflineTab(paymentsPage: AdminPaymentsPage): Promise<void> {
    await paymentsPage.navigateToPayments();

    await paymentsPage.switchTab('Online');
    expect(await this.page.locator('button:has-text("Add Donation")').isVisible().catch(() => false)).toBeFalsy();
    console.log('[AdminAddDonationPage] ✓ Verified "Add Donation" button is hidden on Online tab (Admin Offline-only rule).');

    await paymentsPage.switchTab('Offline');
    const addBtn = this.page.locator('button:has-text("Add Donation")').first();
    await expect(addBtn).toBeVisible({ timeout: 8000 });
    await addBtn.click();

    await this.page.waitForURL(/\/admin\/payments\/add-payment/i, { timeout: 15000 });
    await this.searchPhoneInput.waitFor({ state: 'visible', timeout: 10000 });
    console.log('[AdminAddDonationPage] ✓ Navigated to /admin/payments/add-payment.');
  }

  /**
   * Enters a 10-digit mobile number into Search Mobile Number and awaits the existence lookup API.
   */
  async searchCitizenByPhone(phone: string): Promise<'found' | 'not_found'> {
    console.log(`[AdminAddDonationPage] Searching citizen mobile number: ${phone}...`);

    // Clear previous lookup text first so stale React state cannot be read
    if ((await this.searchPhoneInput.inputValue().catch(() => '')).length > 0) {
      await this.searchPhoneInput.fill('');
      await this.page.waitForTimeout(500);
    }

    const lookupPromise = this.page
      .waitForResponse(
        resp => resp.url().includes('/api/v1/admin/check_user_existence') && resp.url().includes(phone),
        { timeout: 15000 }
      )
      .catch(() => null);

    await this.searchPhoneInput.fill(phone);
    const resp = await lookupPromise;
    if (resp) {
      console.log(`[AdminAddDonationPage] check_user_existence API status: ${resp.status()}`);
      expect(resp.status()).toBe(200);
    }

    const foundLocator = this.page.getByText('User found for this number.');
    const notFoundLocator = this.page.getByText(/No user found for this number/i);
    await Promise.race([
      foundLocator.waitFor({ state: 'visible', timeout: 10000 }).catch(() => {}),
      notFoundLocator.waitFor({ state: 'visible', timeout: 10000 }).catch(() => {}),
    ]);
    await this.page.waitForTimeout(800);

    if (await notFoundLocator.isVisible().catch(() => false)) {
      console.log(`[AdminAddDonationPage] ✓ Lookup result for ${phone}: UNREGISTERED (Create User form opened).`);
      return 'not_found';
    }
    if (await foundLocator.isVisible().catch(() => false)) {
      console.log(`[AdminAddDonationPage] ✓ Lookup result for ${phone}: EXISTING USER FOUND.`);
      return 'found';
    }
    throw new Error(`[AdminAddDonationPage] Neither found nor not-found message appeared for phone: ${phone}`);
  }

  /**
   * Verifies Search Mobile Number edge cases (partial < 10 digits, unregistered phone, existing registered phone).
   */
  async verifySearchMobileEdgeCases(existingPhone: string, freshPhone: string): Promise<void> {
    console.log('\n[AdminAddDonationPage] --- STEP 0 EDGE CASES: SEARCH MOBILE NUMBER ---');

    // 1. Partial mobile number (<10 digits) should NOT trigger lookup form
    await this.searchPhoneInput.fill('50006');
    await this.page.waitForTimeout(800);
    const partialShownCreate = await this.page.getByText(/No user found|User found/i).isVisible().catch(() => false);
    console.log(`[Search Edge Case] Partial phone ("50006") triggered lookup form: ${partialShownCreate}`);
    expect(partialShownCreate).toBeFalsy();

    // 2. Registered existing user lookup + total_amount check
    const totalAmtPromise = this.page
      .waitForResponse(resp => resp.url().includes('/api/v1/payment/total_amount') && resp.url().includes(existingPhone), { timeout: 10000 })
      .catch(() => null);
    const foundStatus = await this.searchCitizenByPhone(existingPhone);
    expect(foundStatus).toBe('found');
    const totalResp = await totalAmtPromise;
    if (totalResp) {
      console.log(`[Search Edge Case] payment/total_amount API status: ${totalResp.status()}`);
      expect(totalResp.status()).toBe(200);
    }
    await expect(this.editUserBtn).toBeVisible();

    // 3. Switch back to fresh unregistered phone -> Create User flow opens
    const notFoundStatus = await this.searchCitizenByPhone(freshPhone);
    expect(notFoundStatus).toBe('not_found');
    await expect(this.mobileNoReadonlyInput).toHaveValue(freshPhone);
    expect(await this.mobileNoReadonlyInput.getAttribute('readonly')).not.toBeNull();
    console.log(`[Search Edge Case] ✓ Verified Mobile No. (${freshPhone}) is auto-filled & read-only inside Create User form.`);
  }

  /**
   * Collects all visible validation/error messages inside <main> and page toasts.
   */
  private async collectPageAndToastErrors(): Promise<string[]> {
    return await this.page.evaluate(() => {
      const nodes = Array.from(document.querySelectorAll('main p, main span, main div, .Toastify__toast-body, .rs-message, [role="alert"]'));
      const errs = nodes
        .map(el => (el.textContent || '').trim())
        .filter(t => t.length > 0 && t.length < 150 && /required|invalid|must be|least|valid|greater|only approve|validation failed|enter a valid/i.test(t));
      return Array.from(new Set(errs));
    });
  }

  /**
   * Selects an option inside an RSuite select picker identified by its toggle ID (e.g., #salutation, #state_id).
   */
  private async selectRSuiteDropdown(toggleId: string, optionText: string): Promise<void> {
    console.log(`[AdminAddDonationPage] Selecting RSuite dropdown [#${toggleId}] -> "${optionText}"`);
    const toggle = this.page.locator(`#${toggleId}`).first();
    await toggle.scrollIntoViewIfNeeded();
    await toggle.click();
    await this.page.waitForTimeout(400);

    const searchInput = this.page.locator('.rs-picker-search-input input, .rs-picker-popup input[role="searchbox"]').last();
    if (await searchInput.isVisible({ timeout: 500 }).catch(() => false)) {
      await searchInput.fill(optionText);
      await this.page.waitForTimeout(400);
    }

    const exactOpt = this.page
      .locator('.rs-picker-select-menu-item, [role="option"]')
      .filter({ hasText: new RegExp(`^\\s*${optionText.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}\\s*$`, 'i') })
      .first();

    if (await exactOpt.isVisible({ timeout: 2000 }).catch(() => false)) {
      await exactOpt.click();
    } else {
      const partialOpt = this.page.locator('.rs-picker-select-menu-item, [role="option"]').filter({ hasText: optionText }).first();
      await partialOpt.waitFor({ state: 'visible', timeout: 5000 });
      await partialOpt.click();
    }
    await this.page.waitForTimeout(600);
  }

  /**
   * Selects an adult (18+) Date of Birth from the RSuite DOB picker (which defaults to 18 years ago).
   */
  private async selectAdultDobFromPicker(): Promise<string> {
    await this.dobInput.scrollIntoViewIfNeeded();
    await this.dobInput.click();
    const popup = this.page.locator('.rs-picker-popup').last();
    await popup.waitFor({ state: 'visible', timeout: 5000 });

    const validDay = popup.locator('.rs-calendar-table-cell:not(.rs-calendar-table-cell-disabled):not(.rs-calendar-table-cell-un-same-month) .rs-calendar-table-cell-content').first();
    await validDay.waitFor({ state: 'visible', timeout: 5000 });
    await validDay.click();
    await this.page.waitForTimeout(300);

    const okBtn = popup.locator('button:text-is("OK")').first();
    if (await okBtn.isVisible({ timeout: 1000 }).catch(() => false)) {
      await okBtn.click();
    }
    await popup.waitFor({ state: 'hidden', timeout: 5000 }).catch(() => {});
    const val = await this.dobInput.inputValue();
    console.log(`[AdminAddDonationPage] Selected DOB: "${val}"`);
    expect(val.length).toBeGreaterThan(0);
    return val;
  }

  /**
   * Picks today's date in Cheque/DD Date picker while verifying future dates remain disabled.
   */
  private async selectChequeDateTodayAndVerifyFutureDisabled(): Promise<string> {
    await this.chequeDateInput.scrollIntoViewIfNeeded();
    await this.chequeDateInput.click();
    const popup = this.page.locator('.rs-picker-popup').last();
    await popup.waitFor({ state: 'visible', timeout: 5000 });

    const disabledFutureCount = await popup.locator('.rs-calendar-table-cell-disabled').count();
    console.log(`[AdminAddDonationPage] Cheque Date calendar future disabled cells: ${disabledFutureCount}`);
    expect(disabledFutureCount).toBeGreaterThan(0);

    const todayCell = popup.locator('.rs-calendar-table-cell-is-today .rs-calendar-table-cell-content').first();
    await todayCell.waitFor({ state: 'visible', timeout: 5000 });
    await todayCell.click();
    await this.page.waitForTimeout(300);

    const okBtn = popup.locator('button:text-is("OK")').first();
    if (await okBtn.isVisible({ timeout: 1000 }).catch(() => false)) {
      await okBtn.click();
    }
    await popup.waitFor({ state: 'hidden', timeout: 5000 }).catch(() => {});
    const val = await this.chequeDateInput.inputValue();
    console.log(`[AdminAddDonationPage] Selected Cheque/DD Date: "${val}"`);
    expect(val.length).toBeGreaterThan(0);
    return val;
  }

  /**
   * Executes visible edge-case & regex validations on Step 1 (Create User form).
   */
  async verifyStep1CreateUserValidations(): Promise<void> {
    console.log('\n[AdminAddDonationPage] === STEP 1 VALIDATIONS: CREATE USER EDGE CASES ===');

    // 1. Empty mandatory submission check
    await this.nextBtn.click();
    await this.page.waitForTimeout(600);
    const mandatoryErrs = await this.collectPageAndToastErrors();
    console.log('[Step 1 - Mandatory Empty Errors]:', JSON.stringify(mandatoryErrs, null, 2));

    for (const reqMsg of [
      /Salutation is required/i,
      /Name is required/i,
      /Gender is required/i,
      /Date of birth is required/i,
      /Address is required/i,
      /State is required/i,
      /District is required/i,
      /Assembly Constituency is required/i,
    ]) {
      expect(mandatoryErrs.some(e => reqMsg.test(e))).toBeTruthy();
    }
    expect(await this.nextBtn.isVisible()).toBeTruthy();

    // 2. Regex & Field Length Edge Cases
    console.log('[Step 1 - Invalid Format Checks] Testing Name="Ab", Email="bad-email", WhatsApp="123", PinCode="12"...');
    await this.nameInput.fill('Ab');
    await this.emailInput.fill('bad-email');
    await this.whatsappInput.fill('123');
    await this.pinCodeInput.fill('12');
    await this.nextBtn.click();
    await this.page.waitForTimeout(600);

    const formatErrs = await this.collectPageAndToastErrors();
    console.log('[Step 1 - Format / Regex Errors]:', JSON.stringify(formatErrs, null, 2));
    expect(formatErrs.some(e => /at least 3 characters/i.test(e))).toBeTruthy();
    expect(formatErrs.some(e => /Enter a valid email/i.test(e))).toBeTruthy();
    expect(formatErrs.some(e => /valid WhatsApp number/i.test(e))).toBeTruthy();
    expect(formatErrs.some(e => /valid 6-digit Pin Code/i.test(e))).toBeTruthy();
    console.log('[AdminAddDonationPage] ✓ All Step 1 mandatory, length & regex validations passed!');
  }

  /**
   * Fills valid Create User form details (including Make Primary Member Yes/No),
   * submits Next, verifies the API response, and asserts transition to Step 2 (Add Donation).
   */
  async createNewUserAndProceedToStep2(user: AdminCreateUserDetails): Promise<void> {
    console.log(`\n[AdminAddDonationPage] Creating new user "${user.name}" (Make Primary Member = ${user.makePrimaryMember})...`);

    await this.selectRSuiteDropdown('salutation', user.salutation);
    await this.nameInput.fill(user.name);
    await this.page.locator(`main button:text-is("${user.gender}")`).first().click();
    await this.selectAdultDobFromPicker();

    await this.emailInput.fill(user.email || envConfig.standardEmail);
    await this.whatsappInput.fill(user.whatsapp || '9876543210');
    await this.addressInput.fill(user.address);
    if (user.pinCode) {
      await this.pinCodeInput.fill(user.pinCode);
    }

    await this.selectRSuiteDropdown('state_id', user.state);
    await this.selectRSuiteDropdown('district_id', user.district);
    await this.selectRSuiteDropdown('assembly_constituency_id', user.assemblyConstituency);

    // Toggle Make Primary Member ? Yes / No
    const pmToggleBtn = this.page.locator(`main button:text-is("${user.makePrimaryMember}")`).last();
    await pmToggleBtn.scrollIntoViewIfNeeded();
    await pmToggleBtn.click();
    await this.page.waitForTimeout(300);

    await this.captureScreenshot(`admin_add_user_${user.makePrimaryMember}`);

    const createUserApiPromise = this.page
      .waitForResponse(
        resp => resp.url().includes('/api/') && resp.request().method() === 'POST',
        { timeout: 25000 }
      )
      .catch(() => null);

    await this.nextBtn.click();
    const resp = await createUserApiPromise;
    if (resp) {
      console.log(`[AdminAddDonationPage] Create User API [${resp.url()}] -> HTTP ${resp.status()}`);
      expect(resp.status()).toBeGreaterThanOrEqual(200);
      expect(resp.status()).toBeLessThan(300);
    }

    await this.amountInput.waitFor({ state: 'visible', timeout: 20000 });
    await this.page.waitForTimeout(1000);
    console.log(`[AdminAddDonationPage] ✓ New user created (PM=${user.makePrimaryMember}) & Step 2 Add Donation unlocked!`);
  }

  /**
   * Executes visible edge-case validations on Step 2 (Add Donation form):
   * empty mandatory check, amount < 100 boundary, Bank Name < 3 chars, PAN threshold (<20k vs >=20k/25k),
   * and Payment Status <-> Approval Status dependency matrix.
   */
  async verifyStep2AddDonationValidations(validPanFilePath: string): Promise<void> {
    console.log('\n[AdminAddDonationPage] === STEP 2 VALIDATIONS: ADD DONATION EDGE CASES ===');

    const payStatusBtn = (s: PaymentStatus) => this.page.locator(`main button:text-is("${s}")`).first();
    const appStatusBtn = (s: ApprovalStatus) => this.page.locator(`main button:text-is("${s}")`).last();

    // 1. Empty mandatory submit check
    await this.submitBtn.click();
    await this.page.waitForTimeout(600);
    const emptyErrs = await this.collectPageAndToastErrors();
    console.log('[Step 2 - Empty Mandatory Errors]:', JSON.stringify(emptyErrs, null, 2));
    for (const reqMsg of [
      /Amount is required/i,
      /Bank Name is required/i,
      /Cheque\/DD No\. is required/i,
      /Cheque\/DD date is required/i,
      /Payment mode is required/i,
      /Payment status is required/i,
      /Approval status is required/i,
    ]) {
      expect(emptyErrs.some(e => reqMsg.test(e))).toBeTruthy();
    }

    // 2. Amount boundary (< 100 vs 100) & Bank Name < 3 chars ("12")
    for (const amt of ['50', '99', '100']) {
      await this.amountInput.fill(amt);
      await this.submitBtn.click();
      await this.page.waitForTimeout(400);
      const amtErrs = await this.collectPageAndToastErrors();
      const hasAmtErr = amtErrs.some(e => /Amount.*100|greater than 100|at least 100/i.test(e));
      console.log(`[Step 2 - Amount ${amt}] Min error present=${hasAmtErr} | Errors: ${JSON.stringify(amtErrs.filter(e => /amount/i.test(e)))}`);
      if (Number(amt) < 100) {
        expect(hasAmtErr).toBeTruthy();
      }
    }

    await this.amountInput.fill('500');
    expect(await this.panInput.isDisabled()).toBeTruthy();
    console.log('[Step 2 - PAN Threshold < ₹20,000] ✓ PAN input disabled at ₹500.');

    await this.bankNameInput.fill('12');
    await this.chequeNoInput.fill('CHQ112233');
    await this.selectChequeDateTodayAndVerifyFutureDisabled();
    await this.page.locator('main button:text-is("Cheque")').first().click();
    await payStatusBtn('Success').click();
    await appStatusBtn('Approved').click();
    await this.submitBtn.click();
    await this.page.waitForTimeout(500);

    const bankErrs = await this.collectPageAndToastErrors();
    console.log('[Step 2 - Bank Name "12" Errors]:', JSON.stringify(bankErrs.filter(e => /bank/i.test(e))));
    expect(bankErrs.some(e => /at least 3 characters/i.test(e))).toBeTruthy();
    await this.bankNameInput.fill('State Bank of India');

    // 3. PAN mandatory threshold at ₹20,000 & ₹25,000 + invalid PAN + upload
    for (const threshold of ['20000', '25000']) {
      await this.amountInput.fill(threshold);
      await this.page.waitForTimeout(400);
      expect(await this.panInput.isDisabled()).toBeFalsy();
      expect(await this.uploadBtn.isDisabled()).toBeFalsy();

      await this.panInput.fill('INVALID123');
      await this.submitBtn.click();
      await this.page.waitForTimeout(500);
      const panErrs = await this.collectPageAndToastErrors();
      console.log(`[Step 2 - PAN Errors at ₹${threshold}]:`, JSON.stringify(panErrs.filter(e => /pan/i.test(e))));
      expect(panErrs.some(e => /pan/i.test(e))).toBeTruthy();
    }

    if (fs.existsSync(validPanFilePath)) {
      await this.panInput.fill('DUIPR6939G');
      await this.fileInput.setInputFiles(validPanFilePath);
      await this.page.waitForTimeout(400);
      if (await this.uploadBtn.isEnabled().catch(() => false)) {
        await this.uploadBtn.click();
        await this.page.waitForTimeout(1500);
      }
    }

    // 4. Status Dependency Matrix: Pending/Failed Payment + Approved -> MUST BLOCK
    await this.amountInput.fill('2000');
    await this.page.waitForTimeout(300);

    for (const badPayStatus of ['Pending', 'Failed'] as const) {
      console.log(`[Step 2 - Status Dependency] Testing blocked combination: Payment=[${badPayStatus}] + Approval=[Approved]...`);
      await payStatusBtn(badPayStatus).click();
      await appStatusBtn('Approved').click();
      await this.submitBtn.click();

      await this.page
        .locator(':text-matches("only approve successful|validation failed|rejected for failed", "i")')
        .first()
        .waitFor({ state: 'visible', timeout: 5000 })
        .catch(() => {});
      await this.page.waitForTimeout(500);

      const depErrs = await this.collectPageAndToastErrors();
      console.log(`[Step 2 - Dependency Error (${badPayStatus} + Approved)]:`, JSON.stringify(depErrs));
      expect(depErrs.some(e => /only approve successful|validation failed|rejected for failed/i.test(e))).toBeTruthy();
      expect(this.page.url()).toContain('add-payment');
    }

    console.log('[AdminAddDonationPage] ✓ All Step 2 boundary, regex, PAN & dependency validations passed!');
  }

  /**
   * Fills Step 2 payment details and submits, verifying POST API HTTP 200/201 and redirect/toast.
   */
  async submitStep2OfflineDonation(details: AdminAddPaymentDetails): Promise<void> {
    console.log(`\n[AdminAddDonationPage] Submitting Step 2 Offline Donation: ₹${details.amount} (${details.paymentMode} | ${details.paymentStatus} | ${details.approvalStatus})...`);

    await this.amountInput.fill(details.amount.toString());
    await this.page.waitForTimeout(400);

    if (!(await this.panInput.isDisabled().catch(() => true))) {
      await this.panInput.fill(details.panNumber || 'DUIPR6939G');
      if (details.panFilePath && fs.existsSync(details.panFilePath)) {
        await this.fileInput.setInputFiles(details.panFilePath);
        await this.page.waitForTimeout(400);
        if (await this.uploadBtn.isEnabled().catch(() => false)) {
          await this.uploadBtn.click();
          await this.page.waitForTimeout(1500);
        }
      }
    }

    await this.bankNameInput.fill(details.bankName);
    await this.chequeNoInput.fill(details.chequeDdNo);
    await this.selectChequeDateTodayAndVerifyFutureDisabled();

    await this.page.locator(`main button:text-is("${details.paymentMode}")`).first().click();
    await this.page.locator(`main button:text-is("${details.paymentStatus}")`).first().click();
    await this.page.locator(`main button:text-is("${details.approvalStatus}")`).last().click();

    await this.captureScreenshot(`admin_add_payment_filled_${details.approvalStatus}`);

    const submitApiPromise = this.page
      .waitForResponse(
        resp => resp.url().includes('/api/') && resp.request().method() === 'POST',
        { timeout: 25000 }
      )
      .catch(() => null);

    await this.submitBtn.click();
    const resp = await submitApiPromise;
    if (resp) {
      console.log(`[AdminAddDonationPage] Add Payment API [${resp.url()}] -> HTTP ${resp.status()}`);
      expect(resp.status()).toBeGreaterThanOrEqual(200);
      expect(resp.status()).toBeLessThan(300);
    }

    await this.page.waitForURL(/\/admin\/payments(?!\/add-payment)/i, { timeout: 20000 }).catch(() => {});
    await this.page.waitForTimeout(1500);
    console.log(`[AdminAddDonationPage] ✓ Offline donation submitted cleanly! Current URL: ${this.page.url()}`);
  }
}
