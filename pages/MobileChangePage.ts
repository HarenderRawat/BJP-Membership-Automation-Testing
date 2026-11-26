import { Page, Locator, expect } from '@playwright/test';
import { BasePage } from './BasePage';
import { OTPHelper } from '../utils/otp-helper';

export class MobileChangePage extends BasePage {
  readonly pageHeading: Locator;

  // Step 1: Current Mobile Verification
  readonly step1Heading: Locator;
  readonly currentMobileInput: Locator;
  readonly step1SendOtpBtn: Locator;
  readonly step1VerifyBtn: Locator;
  readonly phoneMismatchError: Locator;
  readonly invalidOtpError: Locator;

  // Step 2: New Mobile Verification
  readonly step2Heading: Locator;
  readonly newMobileInput: Locator;
  readonly step2SendOtpBtn: Locator;
  readonly step2VerifyBtn: Locator;
  readonly sameNumberError: Locator;

  // Step 3: Enter More Details
  readonly step3Heading: Locator;
  readonly emailInput: Locator;
  readonly reasonSelect: Locator;
  readonly specificReasonTextarea: Locator;
  readonly submitButton: Locator;

  // Modals
  readonly submitReqBtn: Locator;
  readonly confirmOkBtn: Locator;

  // Status / Review Screen
  readonly reviewStatusHeading: Locator;
  readonly reviewStatusMessage: Locator;

  constructor(page: Page) {
    super(page);
    this.pageHeading = page.locator(':text("MOBILE NUMBER CHANGE REQUEST")').first();

    // Step 1 Locators
    this.step1Heading = page.locator('h5:has-text("Verify"), *:has-text("Verify Your Current Mobile Number")').first();
    this.currentMobileInput = page.locator('input[name="phone_number"], input[type="tel"]').first();
    this.step1SendOtpBtn = page.locator('button.number-change-otp-btn, button:has-text("Send OTP")').first();
    this.step1VerifyBtn = page.locator('button.number-change-otp-btn, button:has-text("Verify")').first();
    this.phoneMismatchError = page.locator(':has-text("Entered mobile number does not match your current phone number.")').first();
    this.invalidOtpError = page.locator(':has-text("Invalid otp"), :has-text("Invalid OTP"), [role="alert"]:has-text("Invalid")').first();

    // Step 2 Locators
    this.step2Heading = page.locator('h5:has-text("Verify"), *:has-text("Verify Your New Mobile Number")').first();
    this.newMobileInput = page.locator('input[name="phone_number"], input[type="tel"]').first();
    this.step2SendOtpBtn = page.locator('button.number-change-otp-btn, button:has-text("Send OTP")').first();
    this.step2VerifyBtn = page.locator('button.number-change-otp-btn, button:has-text("Verify")').first();
    this.sameNumberError = page.locator(':has-text("The entered mobile number is your current mobile number.")').first();

    // Step 3 Locators
    this.step3Heading = page.locator('h5:has-text("Enter more details"), *:has-text("Enter more details")').first();
    this.emailInput = page.locator('input[name="email"], input[type="email"], input[placeholder*="email" i]').first();
    this.reasonSelect = page.locator('.MuiSelect-select, [role="combobox"]').first();
    this.specificReasonTextarea = page.locator('textarea[name="specific_reason"], textarea').first();
    this.submitButton = page.locator('button.number-change-submit-btn, button:has-text("Submit")').first();

    // Modals
    this.submitReqBtn = page.locator('button.number-change-submit-req-btn, button:has-text("Submit Request")').first();
    this.confirmOkBtn = page.locator('button.confirm-req-ok-btn, button:has-text("OK"), button:has-text("Ok")').first();

    // Review / Confirmation State
    this.reviewStatusHeading = page.locator('*:has-text("Request Under Review"), p.submit-req-heading').first();
    this.reviewStatusMessage = page.locator('*:has-text("Your request has already been received and is under review. Please wait for confirmation.")').first();
  }

  /**
   * Navigates directly to the Mobile Number Change route.
   */
  async navigateToMobileChange(): Promise<void> {
    console.log('[MobileChangePage] Navigating to /en/dashboard/mobile-number-change...');
    await this.navigateTo('/en/dashboard/mobile-number-change');
    await this.page.waitForTimeout(2000);
    await expect(this.pageHeading).toBeVisible({ timeout: 15000 });
    console.log('[MobileChangePage] ✓ MOBILE NUMBER CHANGE REQUEST page loaded.');
    await this.captureScreenshot('mobile_change_page_loaded');
  }

  /**
   * Step 1: Negative Validation - Enters mismatched current mobile number.
   */
  async verifyCurrentMobileMismatchError(wrongCurrentPhone: string): Promise<void> {
    console.log(`[MobileChangePage] Step 1: Testing mismatch on current mobile: "${wrongCurrentPhone}"...`);
    await this.currentMobileInput.waitFor({ state: 'visible', timeout: 10000 });
    await this.currentMobileInput.click();
    await this.currentMobileInput.fill('');
    await this.currentMobileInput.pressSequentially(wrongCurrentPhone, { delay: 40 });
    await this.currentMobileInput.blur();
    await this.page.waitForTimeout(500);

    // If Send OTP is clicked with wrong phone or error appears on blur
    if (await this.step1SendOtpBtn.isEnabled().catch(() => false)) {
      await this.step1SendOtpBtn.click();
      await this.page.waitForTimeout(800);
    }

    await expect(this.phoneMismatchError).toBeVisible({ timeout: 7000 });
    const errorText = await this.phoneMismatchError.innerText();
    console.log(`[MobileChangePage] ✓ Captured mismatch error: "${errorText.trim()}"`);
    expect(errorText).toContain('Entered mobile number does not match your current phone number.');
    await this.captureScreenshot('step1_current_phone_mismatch');
  }

  /**
   * Step 1: Triggers Send OTP for the correct current registered mobile number.
   */
  async sendCurrentMobileOtp(currentPhone: string): Promise<number> {
    console.log(`[MobileChangePage] Step 1: Sending OTP to current registered mobile: ${currentPhone}...`);
    await this.currentMobileInput.click();
    await this.currentMobileInput.fill('');
    await this.currentMobileInput.pressSequentially(currentPhone, { delay: 40 });
    await this.currentMobileInput.blur();
    await this.page.waitForTimeout(500);

    const triggerTime = Date.now();
    await this.step1SendOtpBtn.click();
    await this.page.waitForTimeout(1000);
    console.log('[MobileChangePage] ✓ Clicked Send OTP for current mobile number.');
    return triggerTime;
  }

  /**
   * Step 1: Negative OTP Test - Enters invalid OTP and asserts error.
   */
  async verifyCurrentMobileInvalidOtp(wrongOtp: string = '123457'): Promise<void> {
    console.log(`[MobileChangePage] Step 1: Testing invalid OTP "${wrongOtp}" on current mobile...`);
    await this.fillOtpBoxes(wrongOtp);
    await this.step1VerifyBtn.click();
    await this.page.waitForTimeout(1000);

    await expect(this.invalidOtpError).toBeVisible({ timeout: 7000 });
    const err = await this.invalidOtpError.innerText();
    console.log(`[MobileChangePage] ✓ Captured invalid OTP error: "${err.trim()}"`);
    expect(err.toLowerCase()).toContain('invalid');
    await this.captureScreenshot('step1_invalid_otp_error');
  }

  /**
   * Step 1: Enters valid OTP and verifies current mobile number.
   */
  async verifyCurrentMobileValidOtp(currentPhone: string, triggerTime: number): Promise<void> {
    console.log(`[MobileChangePage] Step 1: Retrieving fresh OTP for current phone ${currentPhone}...`);
    const validOtp = await OTPHelper.getFreshOtp(currentPhone, triggerTime, 15);
    console.log(`[MobileChangePage] Retrieved Metabase OTP: [${validOtp}]`);
    expect(validOtp).toMatch(/^\d{6}$/);

    await this.fillOtpBoxes(validOtp);
    await this.step1VerifyBtn.click();
    await this.page.waitForTimeout(2000);

    // Assert Step 2 is now active
    await expect(this.step2Heading).toBeVisible({ timeout: 10000 });
    console.log('[MobileChangePage] ✓ Step 1 Verified! Proceeded to Step 2: Verify your new mobile number.');
    await this.captureScreenshot('step2_new_mobile_heading');
  }

  /**
   * Step 2: Negative Validation - Enters current number as new number.
   */
  async verifySameAsCurrentMobileError(currentPhone: string): Promise<void> {
    console.log(`[MobileChangePage] Step 2: Testing same-number error with current phone "${currentPhone}"...`);
    await this.newMobileInput.click();
    await this.newMobileInput.fill('');
    await this.newMobileInput.pressSequentially(currentPhone, { delay: 40 });
    await this.newMobileInput.blur();
    await this.page.waitForTimeout(500);

    if (await this.step2SendOtpBtn.isEnabled().catch(() => false)) {
      await this.step2SendOtpBtn.click();
      await this.page.waitForTimeout(800);
    }

    await expect(this.sameNumberError).toBeVisible({ timeout: 7000 });
    const errorText = await this.sameNumberError.innerText();
    console.log(`[MobileChangePage] ✓ Captured same-as-current error: "${errorText.trim()}"`);
    expect(errorText).toContain('The entered mobile number is your current mobile number.');
    await this.captureScreenshot('step2_same_number_error');
  }

  /**
   * Step 2: Sends OTP to the fresh new mobile number.
   */
  async sendNewMobileOtp(newPhone: string): Promise<number> {
    console.log(`[MobileChangePage] Step 2: Sending OTP to fresh new mobile number: ${newPhone}...`);
    await this.newMobileInput.click();
    await this.newMobileInput.fill('');
    await this.newMobileInput.pressSequentially(newPhone, { delay: 40 });
    await this.newMobileInput.blur();
    await this.page.waitForTimeout(500);

    const triggerTime = Date.now();
    await this.step2SendOtpBtn.click();
    await this.page.waitForTimeout(1000);
    console.log('[MobileChangePage] ✓ Clicked Send OTP for new mobile number.');
    return triggerTime;
  }

  /**
   * Step 2: Verifies OTP sent to the new mobile number.
   */
  async verifyNewMobileOtp(newPhone: string, triggerTime: number): Promise<void> {
    console.log(`[MobileChangePage] Step 2: Retrieving fresh OTP for new phone ${newPhone}...`);
    const validOtp = await OTPHelper.getFreshOtp(newPhone, triggerTime, 15);
    console.log(`[MobileChangePage] Retrieved Metabase OTP for new phone: [${validOtp}]`);
    expect(validOtp).toMatch(/^\d{6}$/);

    await this.fillOtpBoxes(validOtp);
    await this.step2VerifyBtn.click();
    await this.page.waitForTimeout(2000);

    // Assert Step 3 is now active
    await expect(this.step3Heading).toBeVisible({ timeout: 10000 });
    console.log('[MobileChangePage] ✓ Step 2 Verified! Proceeded to Step 3: Enter more details.');
    await this.captureScreenshot('step3_enter_details_heading');
  }

  /**
   * Step 3: Fills email, reason dropdown, specific reason textarea, and submits request.
   */
  async submitChangeDetails(email: string, reasonOption: string, specificReason: string): Promise<void> {
    console.log(`[MobileChangePage] Step 3: Entering email: "${email}"...`);
    await this.emailInput.click();
    await this.emailInput.fill(email);

    console.log(`[MobileChangePage] Step 3: Selecting Reason: "${reasonOption}"...`);
    await this.selectMuiDropdown(this.reasonSelect, reasonOption);
    await this.page.waitForTimeout(500);

    // If specific reason textarea is visible, fill it
    if (await this.specificReasonTextarea.isVisible().catch(() => false)) {
      console.log(`[MobileChangePage] Step 3: Filling specific reason textarea: "${specificReason}"...`);
      await this.specificReasonTextarea.click();
      await this.specificReasonTextarea.fill(specificReason);
      await this.page.waitForTimeout(300);
    }

    // Submit form
    console.log('[MobileChangePage] Step 3: Clicking Submit button...');
    await this.submitButton.click();
    await this.page.waitForTimeout(1000);

    // 1. Submit Request Confirmation Modal
    console.log('[MobileChangePage] Waiting for Submit Request confirmation modal...');
    await this.submitReqBtn.waitFor({ state: 'visible', timeout: 10000 });
    console.log('[MobileChangePage] Clicking "Submit Request" in confirmation dialog...');
    await this.submitReqBtn.click();

    // 2. Success "Request Submitted" Dialog
    console.log('[MobileChangePage] Waiting for Request Submitted success popup...');
    await this.confirmOkBtn.waitFor({ state: 'visible', timeout: 20000 });
    console.log('[MobileChangePage] Clicking "Ok" on Request Submitted popup...');
    await this.confirmOkBtn.click();
    await this.page.waitForTimeout(2000);
  }

  /**
   * Asserts the final "Request Under Review" state.
   */
  async assertRequestUnderReview(currentPhone: string, newPhone: string): Promise<void> {
    console.log('[MobileChangePage] Verifying "Request Under Review" state...');
    await expect(this.page.locator('*:has-text("Request Under Review")').first()).toBeVisible({ timeout: 15000 });

    const pageContent = await this.page.innerText('body');
    console.log('[MobileChangePage] Review screen text summary:\n', pageContent.slice(0, 800));

    expect(pageContent).toContain('Request Under Review');
    expect(pageContent).toContain('Your request has already been received and is under review');
    expect(pageContent).toContain(currentPhone);
    expect(pageContent).toContain(newPhone);

    console.log(`[MobileChangePage] ✓ Verified: Mobile change request from ${currentPhone} to ${newPhone} is Under Review.`);
    await this.captureScreenshot('mobile_change_under_review_verified');
  }

  /**
   * Helper to fill OTP boxes.
   */
  private async fillOtpBoxes(otp: string): Promise<void> {
    for (let i = 0; i < 6; i++) {
      const box = this.page.locator(`input[aria-label*="character ${i + 1}" i]`).first();
      await box.waitFor({ state: 'visible', timeout: 8000 });
      await box.fill(otp[i]);
    }
    await this.page.waitForTimeout(500);
  }
}
