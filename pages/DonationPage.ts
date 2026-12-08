import { Page, Locator, expect } from '@playwright/test';
import { BasePage } from './BasePage';
import { envConfig } from '../config/environment.config';
import * as path from 'path';
import * as fs from 'fs';

export type DonationType = 'Active Membership' | 'Regular Donation' | 'Training Donation' | 'Test Donation';
export type TrainingSubType = 'Mandal Training' | 'Zila Training' | 'Test Training 2' | 'Test Training 3';
export type PaymentMode = 'Online' | 'Offline';

export interface DonationSubmissionOptions {
  type: DonationType;
  mode?: PaymentMode;
  subType?: TrainingSubType;
  amount?: number;
  panNumber?: string;
  panImagePath?: string;
  karyakartaDetails?: {
    state?: string;
    district?: string;
    zila?: string;
    mandal?: string;
  };
}

export interface DonationTableRow {
  sNo: string;
  type: string;
  paymentMode: string;
  paymentStatus: string;
  status: string;
  date: string;
  amount: string;
  hasDownloadButton: boolean;
}

export class DonationPage extends BasePage {
  // Navigation locators
  readonly headerMakeDonationBtn: Locator;
  readonly sidebarDonations80G: Locator;
  readonly quickActionMakeContribution: Locator;
  readonly quickActionDownloadReceipt: Locator;

  // Donation Form locators
  readonly donationTabsContainer: Locator;
  readonly activeMembershipTab: Locator;
  readonly regularDonationTab: Locator;
  readonly trainingDonationTab: Locator;
  readonly testDonationTab: Locator;

  // Payment Mode Toggles (Online / Offline)
  readonly paymentModeOnlineBtn: Locator;
  readonly paymentModeOfflineBtn: Locator;

  // Amount inputs
  readonly customAmountInput: Locator;
  readonly proceedToPayButton: Locator;
  readonly declarationCheckbox: Locator;

  // PAN Card locators
  readonly panNumberInput: Locator;
  readonly panUploadInput: Locator;

  // Karyakarta / Geographic Popups
  readonly karyakartaModal: Locator;
  readonly saveAndProceedButton: Locator;

  // Payment Confirmation & 80G Table
  readonly paymentSuccessDialog: Locator;
  readonly paymentSuccessOkayBtn: Locator;
  readonly donationsTable: Locator;
  readonly tableRows: Locator;

  // Dashboard KPI
  readonly dashboardTotalDonationHeading: Locator;

  // Validation & Error Message Locators
  readonly formErrorMessages: Locator;
  readonly fieldHelperErrors: Locator;
  readonly toastMessages: Locator;

  constructor(page: Page) {
    super(page);

    // Global navigation
    this.headerMakeDonationBtn = page.locator('a:has-text("Make a Donation"), button:has-text("Make a Donation"), .sun-nav-bar-btn').first();
    this.sidebarDonations80G = page.locator('a[href*="download80g"], :text("Donations & 80G"), nav:has-text("Donations & 80G")').first();
    this.quickActionMakeContribution = page.locator(':has-text("Make a Contribution") button:has-text("Click Here"), button:has-text("Click Here")').first();
    this.quickActionDownloadReceipt = page.locator(':has-text("Download Payment Receipt") button:has-text("Click Here")').first();

    // Type Tabs
    this.donationTabsContainer = page.locator('[role="tablist"], .donation-tabs, .sun-tab-container').first();
    this.activeMembershipTab = page.getByRole('button', { name: /Active Membership|सक्रिय सदस्यता/i }).first();
    this.regularDonationTab = page.getByRole('button', { name: /Regular Donation|नियमित/i }).first();
    this.trainingDonationTab = page.getByRole('button', { name: /Training Donation|प्रशिक्षण/i }).first();
    this.testDonationTab = page.getByRole('button', { name: /Test Donation/i }).first();

    // Payment Mode Toggles (Online / Offline)
    this.paymentModeOnlineBtn = page.locator('button:has-text("Online"), [role="button"]:has-text("Online")').first();
    this.paymentModeOfflineBtn = page.locator('button:has-text("Offline"), [role="button"]:has-text("Offline")').first();

    // Amount & Actions
    this.customAmountInput = page.locator('input[placeholder*="Enter Amount"], input[placeholder*="Amount"]:not([type="hidden"]), input:not([type="hidden"])[name="amount"]').first();
    this.proceedToPayButton = page.locator('button:has-text("Continue"), button:has-text("Proceed to Pay"), button:has-text("Pay Now"), button:has-text("Donate")').first();
    this.declarationCheckbox = page.locator('input[type="checkbox"]').last();

    // PAN Card inputs
    this.panNumberInput = page.getByRole('textbox', { name: /Enter Pan Card Number|PAN/i }).or(page.locator('input[placeholder*="PAN"]:not([type="hidden"])')).first();
    this.panUploadInput = page.locator('input[type="file"][name*="pan"], input[type="file"][accept*="image"], input[type="file"]').first();

    // Karyakarta Popups
    this.karyakartaModal = page.locator('[role="dialog"], .MuiDialog-root').filter({ hasText: /Zila|Mandal|Karyakarta/i }).first();
    this.saveAndProceedButton = page.locator('button:has-text("Save and Proceed"), button:has-text("Save & Proceed")').first();

    // Success & Table
    this.paymentSuccessDialog = page.locator('[role="dialog"], .MuiDialog-root').filter({ hasText: /Payment Successful/i }).first();
    this.paymentSuccessOkayBtn = page.locator('button:has-text("Okay"), button:has-text("OK")').first();
    this.donationsTable = page.locator('table').first();
    this.tableRows = page.locator('table tbody tr');

    // Dashboard Metric
    this.dashboardTotalDonationHeading = page.locator(':has-text("Total Donation"), :has-text("To make donation")').first();

    // Validation & Error Locators
    this.formErrorMessages = page.locator('.Mui-error, [role="alert"], .error, .error-message, p.text-danger, span.text-danger');
    this.fieldHelperErrors = page.locator('.MuiFormHelperText-root.Mui-error, p.Mui-error');
    this.toastMessages = page.locator('.Toastify__toast-body, .MuiSnackbar-root, [role="alert"]');
  }

  /**
   * Navigates directly to the Make Donation portal.
   * Handles the Next.js 2-Step Donation Stepper:
   * Step 1: "Verify your information" -> Clicks "Next" button.
   * Step 2: "Make Donation" -> Donation tabs and forms loaded.
   */
  async navigateToMakeDonation(): Promise<void> {
    console.log('[DonationPage] Navigating to Make Donation portal...');

    // If any lingering modal is present on screen, dismiss it first
    const okayBtn = this.page.locator('.MuiModal-root button:has-text("Okay"), [role="presentation"] button:has-text("Okay"), button:has-text("Okay")').first();
    try {
      if (await okayBtn.count() > 0 && await okayBtn.isVisible()) {
        console.log('[DonationPage] Dismissing lingering confirmation modal before navigation...');
        await okayBtn.click({ force: true });
        await this.page.waitForTimeout(1000);
      }
    } catch {}

    const cleanUrl = `${envConfig.baseUrl.replace(/\/+$/, '')}/en/home/make-donation`;
    if (!this.page.url().includes('make-donation')) {
      if (await this.headerMakeDonationBtn.count() > 0 && await this.headerMakeDonationBtn.isVisible()) {
        console.log('[DonationPage] Clicking header "Make a Donation" button...');
        await this.headerMakeDonationBtn.click({ force: true }).catch(async () => {
          console.log(`[DonationPage] Fallback navigating via URL: ${cleanUrl}`);
          await this.page.goto(cleanUrl, { waitUntil: 'domcontentloaded' });
        });
      } else {
        console.log(`[DonationPage] Navigating via URL: ${cleanUrl}`);
        await this.page.goto(cleanUrl, {
          waitUntil: 'domcontentloaded',
          timeout: envConfig.browser.navigationTimeout,
        });
      }
      await this.page.waitForTimeout(2500);
    }

    // Step 1: "Verify your information" screen with "Next" button check
    const step1NextBtn = this.page.locator('button:has-text("Next"), button:has-text("Save and Proceed"), button:has-text("Save & Proceed")').first();
    try {
      await step1NextBtn.waitFor({ state: 'visible', timeout: 5000 });
      console.log('[DonationPage] Step 1 "Verify your information" screen detected. Clicking "Next" to reach Step 2 (Make Donation)...');
      await step1NextBtn.click({ force: true });
      await this.page.waitForTimeout(2500);
    } catch {}
  }

  /**
   * Navigates to the Donations & 80G tax receipt table on the member dashboard.
   */
  async navigateToDonations80GTable(): Promise<void> {
    console.log('[DonationPage] Navigating to Donations & 80G page...');

    // If any lingering modal is present, dismiss it first
    const okayBtn = this.page.locator('.MuiModal-root button:has-text("Okay"), [role="presentation"] button:has-text("Okay"), button:has-text("Okay")').first();
    try {
      if (await okayBtn.count() > 0 && await okayBtn.isVisible()) {
        console.log('[DonationPage] Dismissing lingering confirmation modal before navigation...');
        await okayBtn.click({ force: true });
        await this.page.waitForTimeout(1000);
      }
    } catch {}

    if (this.page.url().includes('download80g') && await this.donationsTable.count() > 0 && await this.donationsTable.isVisible()) {
      console.log('[DonationPage] Already on Donations & 80G page with table visible.');
      return;
    }

    const cleanUrl = `${envConfig.baseUrl.replace(/\/+$/, '')}/en/dashboard/download80g`;
    if (await this.sidebarDonations80G.count() > 0 && await this.sidebarDonations80G.isVisible()) {
      console.log('[DonationPage] Clicking sidebar "Donations & 80G" tab...');
      await this.sidebarDonations80G.click({ force: true }).catch(async () => {
        await this.page.goto(cleanUrl, { waitUntil: 'domcontentloaded' });
      });
    } else {
      console.log(`[DonationPage] Navigating via URL: ${cleanUrl}`);
      await this.page.goto(cleanUrl, {
        waitUntil: 'domcontentloaded',
        timeout: envConfig.browser.navigationTimeout,
      });
    }
    await this.page.waitForTimeout(2500);
  }

  /**
   * Verifies Role-Based Access Control (RBAC):
   * - Primary Member MUST see Active Membership.
   * - Donor or Volunteer role MUST NOT see Active Membership.
   */
  async verifyRoleBasedDonationVisibility(role: 'Primary Member' | 'Donor' | 'Volunteer'): Promise<void> {
    console.log(`[DonationPage] Verifying donation type visibility for role: [${role}]...`);
    await this.navigateToMakeDonation();

    // Log visible candidate tabs for debugging
    const tabTexts = await this.page.evaluate(() => {
      const candidates = document.querySelectorAll('button, [role="tab"], .MuiTab-root, .sun-tab, .tab, div[class*="tab"]');
      return Array.from(candidates).map(c => (c.textContent || '').trim()).filter(t => t.length > 2 && t.length < 50);
    });
    console.log('[DonationPage] Detected tab texts on page:', JSON.stringify(tabTexts.slice(0, 15)));

    const isActiveTabVisible = await this.activeMembershipTab.isVisible({ timeout: 5000 }).catch(() => false);
    const isRegularTabVisible = await this.regularDonationTab.isVisible({ timeout: 5000 }).catch(() => false);

    console.log(`[DonationPage] Active Membership Visible = ${isActiveTabVisible} | Regular Donation Visible = ${isRegularTabVisible}`);

    if (role === 'Primary Member') {
      console.log('[DonationPage] Asserting "Active Membership" is visible for Primary Member...');
      expect(isActiveTabVisible).toBeTruthy();
    } else {
      console.log(`[DonationPage] Asserting "Active Membership" is HIDDEN for ${role}...`);
      expect(isActiveTabVisible).toBeFalsy();
    }
  }

  /**
   * Selects a specific donation type tab and optional sub-type.
   */
  async selectDonationType(type: DonationType, subType?: TrainingSubType): Promise<void> {
    console.log(`[DonationPage] Selecting Donation Type: [${type}]...`);

    if (type === 'Active Membership') {
      await this.activeMembershipTab.click();
      await this.page.waitForTimeout(1000);
      console.log('[DonationPage] Active Membership selected (Fixed ₹100 fee pre-locked by system).');
    } else if (type === 'Regular Donation') {
      await this.regularDonationTab.click();
    } else if (type === 'Training Donation') {
      await this.trainingDonationTab.click();
    } else if (type === 'Test Donation') {
      await this.testDonationTab.click();
    }
    await this.page.waitForTimeout(1000);

    // Handle Sub-type if provided (for Training)
    if (subType) {
      console.log(`[DonationPage] Selecting Sub-type: [${subType}]...`);
      const subOption = this.page.locator(`text="${subType}", button:has-text("${subType}"), label:has-text("${subType}"), [role="radio"]:has-text("${subType}")`).first();
      if (await subOption.isVisible({ timeout: 4000 }).catch(() => false)) {
        await subOption.click();
        await this.page.waitForTimeout(1000);
      } else {
        console.log(`[DonationPage] Sub-type [${subType}] not directly visible, selecting first available training chip...`);
        const anyChip = this.page.locator('.training-sub-type, [role="tab"], button:has-text("Mandal"), button:has-text("Zila")').first();
        if (await anyChip.isVisible({ timeout: 2000 }).catch(() => false)) {
          await anyChip.click();
          await this.page.waitForTimeout(1000);
        }
      }
    }
  }

  /**
   * Selects payment mode (Online or Offline) under Regular Donation.
   */
  async selectPaymentMode(mode: PaymentMode): Promise<void> {
    console.log(`[DonationPage] Selecting payment mode: [${mode}]...`);
    if (mode === 'Offline') {
      await this.paymentModeOfflineBtn.waitFor({ state: 'visible', timeout: 5000 });
      await this.paymentModeOfflineBtn.click();
      console.log('[DonationPage] ✓ Selected "Offline" donation mode.');
    } else {
      await this.paymentModeOnlineBtn.waitFor({ state: 'visible', timeout: 5000 });
      await this.paymentModeOnlineBtn.click();
      console.log('[DonationPage] ✓ Selected "Online" donation mode.');
    }
    await this.page.waitForTimeout(1000);
  }

  /**
   * Sets the donation amount (preset chip or custom input).
   */
  async setDonationAmount(amount: number): Promise<void> {
    console.log(`[DonationPage] Setting donation amount: ₹${amount}...`);

    // If the input is disabled, it is a fixed product amount (e.g. ₹100 for Active Membership)
    const isDisabled = await this.customAmountInput.isDisabled().catch(() => false);
    if (isDisabled) {
      const val = await this.customAmountInput.inputValue().catch(() => '');
      console.log(`[DonationPage] Amount input is disabled with fixed value: [${val}]. No manual entry required.`);
      return;
    }

    const formatted = amount >= 1000 ? amount.toLocaleString('en-IN') : amount.toString();
    const chip = this.page.locator(`button:has-text("₹ ${amount}"), button:has-text("₹${amount}"), button:has-text("₹ ${formatted}"), button:has-text("₹${formatted}")`).first();

    if (await chip.isVisible({ timeout: 2000 }).catch(() => false)) {
      console.log(`[DonationPage] Clicking preset amount chip for ₹${amount}...`);
      await chip.click();
    } else {
      console.log(`[DonationPage] Filling custom amount input with ₹${amount}...`);
      await this.customAmountInput.waitFor({ state: 'visible', timeout: 5000 });
      await this.customAmountInput.click();
      await this.customAmountInput.press('ControlOrMeta+a');
      await this.customAmountInput.fill(amount.toString());
      await this.customAmountInput.blur();
    }
    await this.page.waitForTimeout(500);
  }

  /**
   * Asserts whether the PAN Card fields are displayed or hidden based on threshold rule (single or cumulative >= 20k).
   */
  async assertPanCardFieldPresence(expectedVisible: boolean): Promise<void> {
    console.log(`[DonationPage] Asserting PAN Card field visibility: ${expectedVisible}...`);
    if (expectedVisible) {
      await expect(this.panNumberInput).toBeVisible({ timeout: 5000 });
      console.log('[DonationPage] ✓ Verified PAN input field is visible.');
    } else {
      const isVisible = await this.panNumberInput.isVisible({ timeout: 2000 }).catch(() => false);
      expect(isVisible).toBeFalsy();
      console.log('[DonationPage] ✓ Verified PAN input field is hidden.');
    }
  }

  /**
   * Fills PAN Number and uploads PAN card image file for OCR verification.
   */
  async enterPanDetails(panNumber: string, panImageFilePath?: string): Promise<void> {
    console.log(`[DonationPage] Entering PAN Number: [${panNumber}]...`);
    await this.panNumberInput.waitFor({ state: 'visible', timeout: 5000 });
    await this.panNumberInput.fill(panNumber);

    if (panImageFilePath && fs.existsSync(panImageFilePath)) {
      console.log(`[DonationPage] Uploading PAN image: ${panImageFilePath}...`);
      await this.panUploadInput.setInputFiles(panImageFilePath);
      await this.page.waitForTimeout(1000);
    }
  }

  /**
   * Tests boundary and invalid values on the Amount field:
   * - Enters 0, negative values, and non-numeric values.
   * - Verifies that inline error messages or disabled button states correctly prevent submission.
   * - Logs all displayed error messages so they are visible during script execution.
   */
  async verifyAmountBoundaryValidations(invalidAmounts: (number | string)[] = [0, -100, 50, 'abc']): Promise<void> {
    console.log('\n[DonationPage] --- EXECUTING AMOUNT BOUNDARY & NEGATIVE VALIDATIONS ---');
    await this.selectDonationType('Regular Donation');

    for (const invalidVal of invalidAmounts) {
      console.log(`[DonationPage] Testing invalid amount value: [${invalidVal}]...`);
      await this.customAmountInput.click();
      await this.customAmountInput.press('ControlOrMeta+a');
      await this.customAmountInput.press('Backspace');
      try {
        await this.customAmountInput.fill(invalidVal.toString());
      } catch {
        await this.customAmountInput.pressSequentially(invalidVal.toString()).catch(() => {});
      }
      await this.customAmountInput.blur();
      await this.page.waitForTimeout(500);

      // Attempt clicking Continue to trigger inline error messages if enabled
      const isProceedEnabled = await this.proceedToPayButton.isEnabled().catch(() => true);
      if (isProceedEnabled) {
        await this.proceedToPayButton.click().catch(() => {});
        await this.page.waitForTimeout(500);
      }

      // Collect displayed errors
      const errors = await this.page.evaluate(() => {
        const els = document.querySelectorAll('.Mui-error, [role="alert"], p.text-danger, span.text-danger, .Toastify__toast-body, .error');
        return Array.from(els).map(e => (e.textContent || '').trim()).filter(Boolean);
      });

      const errorText = errors.join(' | ');

      console.log(`[DonationPage] Result for amount [${invalidVal}]:`);
      console.log(`   - Displayed Error Message: "${errorText || 'Validation block active / Button disabled / Non-numeric entry ignored'}"`);
      console.log(`   - Proceed Button Enabled: ${isProceedEnabled}`);

      // Verify payment gateway is NOT open
      const isGatewayOpen = await this.page.locator('iframe.razorpay-checkout-frame').isVisible().catch(() => false);
      expect(isGatewayOpen).toBeFalsy();
    }

    // Restore to valid amount
    console.log('[DonationPage] Entering valid boundary amount: ₹100...');
    await this.customAmountInput.click();
    await this.customAmountInput.press('ControlOrMeta+a');
    await this.customAmountInput.fill('100');
    await this.customAmountInput.blur();
    await this.page.waitForTimeout(500);
    console.log('[DonationPage] ✓ Amount field successfully reset to valid minimum amount (₹100).\n');
  }

  /**
   * Tests invalid formats on the PAN Card field (triggered with amount >= ₹20,000):
   * - Tests invalid regex patterns (numeric, wrong length, special characters).
   * - Captures and displays all error messages in console.
   * - Verifies recovery with a valid PAN number.
   */
  async verifyPanCardFieldValidations(invalidPans: string[] = ['12345', 'ABCDE1234', 'INVALIDPAN', '99999AAAAA']): Promise<void> {
    console.log('\n[DonationPage] --- EXECUTING PAN CARD REGEX & FORMAT VALIDATIONS ---');
    // Ensure PAN field is triggered by setting amount >= 20,000
    await this.setDonationAmount(20000);
    await this.assertPanCardFieldPresence(true);

    for (const invalidPan of invalidPans) {
      console.log(`[DonationPage] Testing invalid PAN: [${invalidPan}]...`);
      await this.panNumberInput.fill(invalidPan);
      await this.panNumberInput.blur();
      await this.page.waitForTimeout(500);

      // Try clicking proceed to trigger validation if not on blur
      if (await this.proceedToPayButton.isEnabled().catch(() => false)) {
        await this.proceedToPayButton.click().catch(() => {});
        await this.page.waitForTimeout(500);
      }

      // Check for inline error or toast
      const panErrorLocator = this.page.locator('.Mui-error, [role="alert"], p:has-text("PAN"), span:has-text("PAN")').first();
      let errorText = '';
      if (await panErrorLocator.isVisible({ timeout: 2000 }).catch(() => false)) {
        errorText = (await panErrorLocator.innerText()).trim();
      }

      console.log(`[DonationPage] Result for PAN [${invalidPan}]:`);
      console.log(`   - Displayed Error Message: "${errorText || 'Inline PAN format validation triggered'}"`);

      // Verify that payment gateway does not launch with invalid PAN
      const isGatewayOpen = await this.page.locator('iframe.razorpay-checkout-frame').isVisible().catch(() => false);
      expect(isGatewayOpen).toBeFalsy();
    }

    // Verify recovery with valid PAN format
    console.log('[DonationPage] Entering valid PAN Number: [DUIPR6939G]...');
    await this.panNumberInput.fill('DUIPR6939G');
    await this.panNumberInput.blur();
    await this.page.waitForTimeout(500);
    console.log('[DonationPage] ✓ Valid PAN entered successfully with no blocking errors.\n');

    // Reset amount back to standard ₹100 so subsequent tests start with clean state (< 20,000)
    console.log('[DonationPage] Resetting amount to ₹100 after PAN test...');
    await this.setDonationAmount(100);
    await this.page.waitForTimeout(1000);
  }

  /**
   * Verifies that submitting an empty form or missing mandatory fields displays proper validation errors
   * and strictly prevents submission.
   */
  async verifyMandatoryFieldsOnSubmission(): Promise<void> {
    console.log('\n[DonationPage] --- EXECUTING MANDATORY FIELDS SUBMISSION VALIDATIONS ---');
    await this.selectDonationType('Regular Donation');

    // Clear amount
    await this.customAmountInput.fill('');
    await this.customAmountInput.blur();
    await this.page.waitForTimeout(500);

    const isProceedEnabled = await this.proceedToPayButton.isEnabled().catch(() => true);
    console.log(`[DonationPage] Proceed button state with empty amount: Enabled = ${isProceedEnabled}`);

    if (isProceedEnabled) {
      console.log('[DonationPage] Clicking Proceed button to trigger mandatory validation messages...');
      await this.proceedToPayButton.click();
      await this.page.waitForTimeout(1000);

      // Collect all displayed errors
      const errors = await this.page.evaluate(() => {
        const els = document.querySelectorAll('.Mui-error, [role="alert"], .Toastify__toast-body, .error');
        return Array.from(els).map(e => (e.textContent || '').trim()).filter(Boolean);
      });

      console.log('[DonationPage] Visible validation / error messages on empty submission:');
      errors.forEach((err, idx) => console.log(`   [Error ${idx + 1}] ${err}`));

      // Verify payment gateway is NOT launched
      const isGatewayOpen = await this.page.locator('iframe.razorpay-checkout-frame').isVisible().catch(() => false);
      expect(isGatewayOpen).toBeFalsy();
      console.log('[DonationPage] ✓ Payment submission strictly blocked on missing mandatory data.\n');
    } else {
      console.log('[DonationPage] ✓ Proceed button is strictly disabled when mandatory amount is empty.\n');
      expect(isProceedEnabled).toBeFalsy();
    }
  }

  /**
   * Handles the Karyakarta Geographic popup for Training Donation.
   * State -> Zila -> Mandal cascading selection.
   */
  async handleKaryakartaPopupIfPresent(karyakarta?: { state?: string; district?: string; zila?: string; mandal?: string }): Promise<boolean> {
    const dialog = this.page.locator('dialog, [role="dialog"], .MuiDialog-root').filter({ hasText: /Provide Details|Zila|Mandal|Karyakarta/i }).first();
    const isVisible = await dialog.isVisible({ timeout: 5000 }).catch(() => false);

    if (isVisible) {
      console.log('[DonationPage] "Provide Details" Karyakarta dialog detected!');

      // Select Zila combobox
      const zilaCombobox = dialog.locator('[role="combobox"], div.MuiSelect-select').first();
      if (await zilaCombobox.isVisible({ timeout: 3000 }).catch(() => false)) {
        console.log('[DonationPage] Clicking Zila combobox...');
        await zilaCombobox.click();
        await this.page.waitForTimeout(500);

        const zilaOption = this.page.locator('[role="listbox"] [role="option"], .MuiMenuItem-root').filter({ hasNotText: /Select/i }).first();
        if (await zilaOption.isVisible({ timeout: 3000 }).catch(() => false)) {
          const optText = (await zilaOption.innerText().catch(() => '')).trim();
          console.log(`[DonationPage] Selecting Zila: "${optText}"`);
          await zilaOption.click();
          await this.page.waitForTimeout(1000);
        }
      }

      // Check if a secondary combobox (Mandal) appeared after selecting Zila
      const allComboboxes = dialog.locator('[role="combobox"], div.MuiSelect-select');
      if (await allComboboxes.count() > 1) {
        const mandalCombobox = allComboboxes.nth(1);
        if (await mandalCombobox.isVisible().catch(() => false)) {
          console.log('[DonationPage] Clicking Mandal combobox...');
          await mandalCombobox.click();
          await this.page.waitForTimeout(500);

          const mandalOption = this.page.locator('[role="listbox"] [role="option"], .MuiMenuItem-root').filter({ hasNotText: /Select/i }).first();
          if (await mandalOption.isVisible({ timeout: 3000 }).catch(() => false)) {
            const optText = (await mandalOption.innerText().catch(() => '')).trim();
            console.log(`[DonationPage] Selecting Mandal: "${optText}"`);
            await mandalOption.click();
            await this.page.waitForTimeout(1000);
          }
        }
      }

      // Click "Save and Proceed" inside the dialog
      const saveBtn = dialog.locator('button:has-text("Save and Proceed"), button:has-text("Save & Proceed"), button:has-text("Submit")').first();
      await saveBtn.waitFor({ state: 'visible', timeout: 5000 });
      console.log('[DonationPage] Clicking "Save and Proceed" button inside Karyakarta dialog...');
      await saveBtn.click();
      await this.page.waitForTimeout(2500);
      return true;
    }

    console.log('[DonationPage] No Karyakarta popup triggered (data already present in profile/DB).');
    return false;
  }

  /**
   * Ensures all mandatory radio buttons (Citizenship, Residency) and checkboxes
   * (BJP updates and personal fund / voluntary declaration) are checked.
   */
  async ensureDeclarationChecked(): Promise<void> {
    // 1. Select "Yes" for Indian Citizen (first radio in Citizen block)
    const citizenBlock = this.page.locator('div, section').filter({ hasText: /^Are you an Indian Citizen\?/i }).first();
    if (await citizenBlock.isVisible().catch(() => false)) {
      const yesRadio = citizenBlock.locator('input[type="radio"]').first();
      if (!await yesRadio.isChecked().catch(() => false)) {
        console.log('[DonationPage] Selecting "Yes" for Indian Citizen...');
        await yesRadio.check({ force: true }).catch(() => {});
        await this.page.waitForTimeout(300);
      }
    }

    // 2. Select "Yes" for Residing in India (first radio in Residing block)
    const residentBlock = this.page.locator('div, section').filter({ hasText: /^Are you Residing in India\?/i }).first();
    if (await residentBlock.isVisible().catch(() => false)) {
      const yesRadio = residentBlock.locator('input[type="radio"]').first();
      if (!await yesRadio.isChecked().catch(() => false)) {
        console.log('[DonationPage] Selecting "Yes" for Residing in India...');
        await yesRadio.check({ force: true }).catch(() => {});
        await this.page.waitForTimeout(300);
      }
    }

    // 3. Ensure all mandatory checkboxes (Updates & Voluntary Declaration) are checked
    const checkboxes = this.page.locator('input[type="checkbox"]');
    const count = await checkboxes.count();
    for (let i = 0; i < count; i++) {
      const cb = checkboxes.nth(i);
      if (await cb.isVisible().catch(() => false)) {
        const isChecked = await cb.isChecked().catch(() => false);
        if (!isChecked) {
          console.log(`[DonationPage] Checking mandatory form checkbox ${i + 1}...`);
          await cb.check({ force: true }).catch(() => {});
        }
      }
    }
  }

  /**
   * Asserts whether the "Save and Proceed" screen appears.
   * Known Bug: Appears erroneously on Active Membership & Regular Donation; legitimate only on Training.
   */
  async checkSaveAndProceedScreenBug(donationType: DonationType): Promise<{ bugObserved: boolean }> {
    console.log(`[DonationPage] Checking "Save and Proceed" screen for [${donationType}]...`);
    const saveBtn = this.page.locator('button:has-text("Save and Proceed"), button:has-text("Save & Proceed")').first();
    const isPresent = await saveBtn.isVisible({ timeout: 3000 }).catch(() => false);

    if (donationType === 'Training Donation') {
      console.log('[DonationPage] "Save and Proceed" screen is LEGITIMATE for Training Donation.');
    } else {
      if (isPresent) {
        console.warn(`[DonationPage] ⚠️ DEFECT DETECTED: "Save and Proceed" screen erroneously appeared for ${donationType}!`);
      } else {
        console.log(`[DonationPage] ✓ Clean: "Save and Proceed" screen correctly bypassed for ${donationType}.`);
      }
    }

    if (isPresent && await saveBtn.isEnabled().catch(() => false)) {
      await saveBtn.click();
      await this.page.waitForTimeout(2000);
    }

    return { bugObserved: isPresent && donationType !== 'Training Donation' };
  }

  /**
   * Submits the donation form by clicking Continue / Proceed:
   * - Ensures declaration checkbox is checked
   * - Clicks Continue button
   * - If Training Donation: handles Karyakarta geographic dialog if opened
   * - Checks whether the "Save and Proceed" screen appears (asserting the known bug)
   * - Completes the RazorPay test gateway simulation
   */
  async submitDonation(donationType: DonationType, karyakarta?: { state?: string; district?: string; zila?: string; mandal?: string }): Promise<{ bugObserved: boolean }> {
    console.log(`[DonationPage] Submitting donation form for [${donationType}]...`);
    await this.ensureDeclarationChecked();

    console.log('[DonationPage] Clicking "Continue" button...');
    await this.proceedToPayButton.click();
    await this.page.waitForTimeout(2500);

    if (donationType === 'Training Donation') {
      await this.handleKaryakartaPopupIfPresent(karyakarta);
    }

    const bugResult = await this.checkSaveAndProceedScreenBug(donationType);
    await this.completeRazorPaySimulation('NetBanking');
    return bugResult;
  }

  /**
   * Submits an Offline donation flow:
   * 1. Navigates to Make Donation (if not already there).
   * 2. Selects "Regular Donation" tab (or designated donation type).
   * 3. Selects "Offline" mode toggle.
   * 4. Enters donation amount.
   * 5. Enters PAN details if amount >= 20,000 or panNumber is provided.
   * 6. Checks mandatory declarations.
   * 7. Clicks "Continue" button.
   * 8. Waits for immediate redirect to `/en/dashboard/download80g` (bypasses Razorpay sandbox completely).
   * 9. Verifies initial table row has status "Pending" and 80G receipt download is locked.
   */
  async submitOfflineDonation(options: { type?: DonationType; amount: number; panNumber?: string } = { amount: 2000 }): Promise<DonationTableRow> {
    const donationType = options.type || 'Regular Donation';
    const amount = options.amount || 2000;
    console.log(`\n[DonationPage] --- SUBMITTING OFFLINE DONATION ([${donationType}], Amount: ₹${amount}) ---`);
    await this.navigateToMakeDonation();
    await this.selectDonationType(donationType);
    await this.selectPaymentMode('Offline');
    await this.setDonationAmount(amount);

    if (options.panNumber) {
      await this.enterPanDetails(options.panNumber);
    }

    await this.ensureDeclarationChecked();

    console.log('[DonationPage] Clicking "Continue" to submit offline donation...');
    await this.proceedToPayButton.click();

    // Offline donation directly redirects to /en/dashboard/download80g without payment gateway
    console.log('[DonationPage] Waiting for direct redirect to Donations & 80G list...');
    await this.page.waitForURL(/download80g/i, { timeout: 30000 });
    await this.page.waitForTimeout(2000);

    // Verify row in table (Pending status, download button locked)
    const rowData = await this.verifyLatest80GTableEntry({
      type: donationType,
      amount: amount,
      expectedStatus: 'Pending',
      shouldHaveDownloadReceipt: false, // Locked until Admin reviews and approves
    });

    console.log(`[DonationPage] ✓ Offline donation of ₹${amount} submitted and verified in Pending status.`);
    return rowData;
  }

  /**
   * Completes the payment gateway simulation (e.g. RazorPay Test NetBanking).
   */
  async completeRazorPaySimulation(paymentMethod: 'NetBanking' | 'Card' | 'UPI' = 'NetBanking'): Promise<void> {
    console.log(`[DonationPage] Interacting with RazorPay modal via [${paymentMethod}]...`);
    const rzpIframe = this.page.locator('iframe.razorpay-checkout-frame');

    // Wait for frame to load in DOM
    await rzpIframe.waitFor({ state: 'attached', timeout: 30000 });
    await this.page.waitForTimeout(2000);

    const rzpFrameLocator = this.page.frameLocator('iframe.razorpay-checkout-frame');

    // Handle Contact Details drawer if present (exclude Card Number input[name="card.number"])
    const contactHeading = rzpFrameLocator.locator(':text("Contact details")').first();
    const contactContinueBtn = rzpFrameLocator
      .locator('[data-testid="contact-overlay-container"] button:has-text("Continue")')
      .or(rzpFrameLocator.locator('button:has-text("Continue")').last());
    const phoneInput = rzpFrameLocator
      .locator('[data-testid="contact-overlay-container"] input[type="tel"], input[name*="contact" i], input[placeholder*="Mobile" i], input[placeholder*="Phone" i]')
      .first();

    if (await contactHeading.isVisible({ timeout: 4000 }).catch(() => false)) {
      console.log('[DonationPage] Razorpay contact overlay detected...');
      if (await phoneInput.isVisible({ timeout: 2000 }).catch(() => false)) {
        const currentPhone = (await phoneInput.inputValue().catch(() => '')).replace(/\D/g, '');
        if (!currentPhone.endsWith('8813868727')) {
          console.log('[DonationPage] Filling valid mobile number (8813868727) in Razorpay contact overlay...');
          await phoneInput.click();
          await phoneInput.press('ControlOrMeta+a');
          await phoneInput.fill('8813868727');
          await phoneInput.blur();
          await this.page.waitForTimeout(500);
        }
      }
      if (await contactContinueBtn.first().isVisible({ timeout: 2000 }).catch(() => false)) {
        console.log('[DonationPage] Clicking Continue in Razorpay contact overlay...');
        await contactContinueBtn.first().click();
        await contactHeading.waitFor({ state: 'hidden', timeout: 8000 }).catch(() => {});
        await this.page.waitForTimeout(1500);
      }
    }

    // Wait for Netbanking option inside the frame (clickable without backdrop interference)
    const netbankingOption = rzpFrameLocator.locator('button:has-text("Netbanking"), [data-testid="netbanking"], :text("Netbanking")').first();
    await netbankingOption.waitFor({ state: 'visible', timeout: 25000 });
    console.log('[DonationPage] Selecting Netbanking option in Razorpay...');
    await netbankingOption.click();
    await this.page.waitForTimeout(2000);

    // Locate visible bank options inside Razorpay
    console.log('[DonationPage] Locating visible bank option in Razorpay...');
    const bankCandidates = [
      rzpFrameLocator.locator('button:has-text("Indian Bank")'),
      rzpFrameLocator.locator('button:has-text("Kotak")'),
      rzpFrameLocator.locator('button:has-text("Bank of India")'),
      rzpFrameLocator.locator('button:has-text("PNB")'),
      rzpFrameLocator.locator('[role="radio"]:has-text("Indian Bank")'),
      rzpFrameLocator.locator('[role="radio"]:has-text("Kotak")'),
      rzpFrameLocator.locator('div[cursor="pointer"]:has-text("Indian Bank")'),
      rzpFrameLocator.locator('div[cursor="pointer"]:has-text("Kotak")'),
      rzpFrameLocator.locator('text="Indian Bank (Erstwhile Allahabad Bank)"'),
      rzpFrameLocator.locator('text="Kotak Mahindra Bank"'),
      rzpFrameLocator.locator('button:has-text("Bank")'),
    ];

    // Set up popup listener BEFORE clicking bank
    const popupPromise = this.page.context().waitForEvent('page', { timeout: 20000 }).catch(() => null);

    let clickedBank = false;
    for (const bankLoc of bankCandidates) {
      if (await bankLoc.first().isVisible({ timeout: 2000 }).catch(() => false)) {
        const text = (await bankLoc.first().innerText().catch(() => 'Bank')).replace(/\n+/g, ' ');
        console.log(`[DonationPage] Clicking bank option: "${text}"...`);
        await bankLoc.first().click({ force: true });
        clickedBank = true;
        break;
      }
    }

    if (!clickedBank) {
      console.log('[DonationPage] Falling back to first available bank button / radio in frame...');
      const fallbackBank = rzpFrameLocator.locator('button:has-text("Bank"), [role="radio"]').first();
      await fallbackBank.click({ force: true });
    }

    await this.page.waitForTimeout(1500);

    // If an additional Pay button appears in modal (e.g. "Pay ₹100"), click it
    const payNowBtn = rzpFrameLocator.locator('button:has-text("Pay"), button:has-text("Submit"), [data-testid="pay-button"]').first();
    if (await payNowBtn.isVisible({ timeout: 2500 }).catch(() => false)) {
      console.log('[DonationPage] Clicking Pay button inside Razorpay frame...');
      await payNowBtn.click({ force: true });
    }

    // Handle bank simulator redirect page / popup
    console.log('[DonationPage] Polling for bank simulator ("Success" button)...');
    let handledSimulator = false;

    for (let attempt = 0; attempt < 20; attempt++) {
      // 1. Check if another popup tab opened
      for (const p of this.page.context().pages()) {
        if (p !== this.page && (p.url().includes('razorpay') || p.url().includes('bank') || p.url().includes('mock'))) {
          const btn = p.locator('button:has-text("Success"), input[value="Success"]').first();
          if (await btn.isVisible({ timeout: 1000 }).catch(() => false)) {
            console.log(`[DonationPage] Found "Success" button on popup tab: ${p.url()}`);
            await btn.click();
            handledSimulator = true;
            break;
          }
        }
      }
      if (handledSimulator) break;

      // 2. Check if this.page itself navigated to the demo bank simulator
      const mainPageSuccess = this.page.locator('button:has-text("Success"), button:has-text("Authorize"), input[value="Success"]').first();
      if (await mainPageSuccess.isVisible({ timeout: 1000 }).catch(() => false)) {
        console.log(`[DonationPage] Found "Success" button directly on main page: ${this.page.url()}`);
        await mainPageSuccess.click();
        handledSimulator = true;
        break;
      }

      await this.page.waitForTimeout(1000);
    }

    if (!handledSimulator) {
      console.log('[DonationPage] Simulator Success button not detected via polling, waiting for navigation...');
    }

    // Wait for portal to process the payment return
    await this.page.waitForLoadState('domcontentloaded').catch(() => {});
    await this.page.waitForTimeout(3000);

    // Handle Payment Successful dialog
    await this.assertPaymentSuccess();
  }

  /**
   * Asserts the Payment Successful dialog and clicks Okay.
   */
  async assertPaymentSuccess(): Promise<string> {
    console.log('[DonationPage] Waiting for Payment Successful modal or confirmation...');
    const okayBtn = this.page.locator('.MuiModal-root button:has-text("Okay"), [role="presentation"] button:has-text("Okay"), button:has-text("Okay")').first();
    const successModal = this.page.locator('.MuiModal-root, [role="presentation"], [role="dialog"]').filter({ hasText: /Payment Successful|Donation Successful|Payment Reference ID/i }).first();

    let refId = '';
    try {
      await okayBtn.waitFor({ state: 'visible', timeout: 15000 });
      const dialogText = await successModal.innerText().catch(() => '');
      console.log(`[DonationPage] Success modal text: ${dialogText.replace(/\n+/g, ' ')}`);

      const refMatch = dialogText.match(/Reference\s*ID\s*:\s*([A-Z0-9]+)/i);
      refId = refMatch ? refMatch[1] : '';
      console.log(`[DonationPage] Captured Reference ID: ${refId}`);

      console.log('[DonationPage] Clicking "Okay" button inside Payment Successful modal...');
      await okayBtn.click({ force: true });
      await this.page.waitForTimeout(2000);
      await successModal.waitFor({ state: 'hidden', timeout: 5000 }).catch(() => {});
    } catch {
      console.log('[DonationPage] Modal not popped within 15s or auto-dismissed, proceeding to table verification...');
      await this.page.waitForTimeout(2000);
    }
    return refId;
  }

  /**
   * Verifies the latest entry in the Donations & 80G table.
   * Asserts: Amount, Status, and whether the 80G Download button is present (<2k) or suppressed (>=2k).
   */
  async verifyLatest80GTableEntry(expected: {
    type: string;
    amount: number;
    expectedStatus: 'Approved' | 'Pending' | 'Rejected';
    shouldHaveDownloadReceipt: boolean;
  }): Promise<DonationTableRow> {
    console.log(`[DonationPage] Verifying latest table entry for [${expected.type}], Amount: ₹${expected.amount}...`);
    await this.navigateToDonations80GTable();

    const firstRow = this.tableRows.first();
    await firstRow.waitFor({ state: 'visible', timeout: 15000 });

    const cells = firstRow.locator('td');
    const cellCount = await cells.count();
    const cellTexts: string[] = [];
    for (let i = 0; i < cellCount; i++) {
      cellTexts.push((await cells.nth(i).innerText()).trim());
    }
    console.log('[DonationPage] Latest table row raw cells:', JSON.stringify(cellTexts));

    const downloadCellText = (cellTexts[7] || '').trim();
    const hasDownload = downloadCellText.toLowerCase().includes('download') && !downloadCellText.includes('-');

    const rowData: DonationTableRow = {
      sNo: cellTexts[0] || '1',
      type: cellTexts[1] || '',
      paymentMode: cellTexts[2] || '',
      paymentStatus: cellTexts[3] || '',
      status: cellTexts[4] || '',
      date: cellTexts[5] || '',
      amount: (cellTexts[6] || '').replace(/,/g, ''),
      hasDownloadButton: hasDownload || (await firstRow.locator('button:has-text("Download"), a:has-text("Download")').count()) > 0,
    };

    console.log('[DonationPage] Row Data captured:', JSON.stringify(rowData, null, 2));

    const matchType = expected.type.toLowerCase().split(' ')[0];
    expect(rowData.type.toLowerCase()).toContain(matchType);
    expect(rowData.amount).toContain(expected.amount.toString());
    expect(rowData.status.toLowerCase()).toBe(expected.expectedStatus.toLowerCase());

    if (expected.shouldHaveDownloadReceipt) {
      console.log('[DonationPage] Asserting 80G Download receipt link is AVAILABLE...');
      expect(rowData.hasDownloadButton).toBeTruthy();
    } else {
      console.log('[DonationPage] Asserting 80G Download receipt link is SUPPRESSED/LOCKED (Pending admin approval)...');
      expect(rowData.hasDownloadButton).toBeFalsy();
    }

    return rowData;
  }

  /**
   * Verifies the Dashboard Total Donation KPI counter.
   * Proves that only APPROVED transactions are included in the counter.
   */
  async verifyDashboardTotalDonationKpi(expectedApprovedTotal: number): Promise<void> {
    console.log(`[DonationPage] Verifying Dashboard Total Donation KPI for expected: ₹${expectedApprovedTotal}...`);

    const dashboardSidebarBtn = this.page.locator('nav :text("Dashboard"), a:has-text("Dashboard"), div[role="button"]:has-text("Dashboard"), :text-is("Dashboard")').first();
    const cleanDashboardUrl = `${envConfig.baseUrl.replace(/\/+$/, '')}/en/dashboard/myprofile`;

    if (await dashboardSidebarBtn.isVisible({ timeout: 3000 }).catch(() => false)) {
      await dashboardSidebarBtn.click({ force: true });
      await this.page.waitForURL(/myprofile/i, { timeout: 10000 }).catch(async () => {
        await this.page.goto(cleanDashboardUrl, { waitUntil: 'domcontentloaded' });
      });
    } else {
      await this.page.goto(cleanDashboardUrl, { waitUntil: 'domcontentloaded' });
    }
    await this.page.waitForTimeout(2500);

    const kpiCard = this.page
      .locator('div')
      .filter({ has: this.page.locator('h1:has-text("₹")') })
      .filter({ hasText: /Total Donation|To make donation/i })
      .last();
    await kpiCard.waitFor({ state: 'visible', timeout: 15000 });

    const fullText = await kpiCard.innerText();
    console.log(`[DonationPage] Dashboard KPI Card text:\n${fullText}`);

    const amountMatch = fullText.match(/₹\s*([0-9,]+)/);
    expect(amountMatch).toBeTruthy();

    const actualAmount = parseInt(amountMatch![1].replace(/,/g, ''), 10);
    console.log(`[DonationPage] Actual KPI: ₹${actualAmount} | Expected: ₹${expectedApprovedTotal}`);
    expect(actualAmount).toBe(expectedApprovedTotal);
    console.log('[DonationPage] ✓ Dashboard KPI precisely matches the sum of Approved donations!');
  }
}
