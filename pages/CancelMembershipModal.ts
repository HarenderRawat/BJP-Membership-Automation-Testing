import { Page, Locator, expect } from '@playwright/test';
import { BasePage } from './BasePage';
import { OTPHelper } from '../utils/otp-helper';

export class CancelMembershipModal extends BasePage {
  readonly overlay: Locator;
  readonly container: Locator;
  readonly title: Locator;
  readonly closeButton: Locator;
  readonly reasonLabel: Locator;
  readonly reasonTextarea: Locator;
  readonly mobileLabel: Locator;
  readonly mobileInput: Locator;
  readonly sendOtpButton: Locator;

  // Validation Locators
  readonly phoneMismatchError: Locator;
  readonly invalidOtpToast: Locator;

  // OTP Verification Screen
  readonly otpBoxes: Locator;
  readonly verifyOtpButton: Locator;
  readonly resendOtpLink: Locator;
  readonly resendTimerText: Locator;

  // Confirmation Popup Dialog (Image 3)
  readonly confirmDialog: Locator;
  readonly confirmButton: Locator;
  readonly cancelConfirmButton: Locator;

  // Success Popup Dialog (Image 4)
  readonly successDialog: Locator;
  readonly successHeading: Locator;
  readonly successMessage: Locator;

  // Already Requested Dialog (Image 5)
  readonly alreadyRequestedBanner: Locator;

  constructor(page: Page) {
    super(page);
    this.overlay = page.locator('.modal-overlay');
    this.container = page.locator('.modal-container, [role="dialog"]').first();
    this.title = page.locator(':text("Cancel Membership")').first();
    this.closeButton = page.locator('button.close-button, :text("×"), button:has-text("✕")').first();
    this.reasonLabel = page.locator(':text("Reason *")');
    this.reasonTextarea = page.locator('.modal-container textarea, [role="dialog"] textarea').first();
    this.mobileLabel = page.locator('label, p').filter({ hasText: /full mobile number/i }).first();
    this.mobileInput = page.locator('.modal-container input[type="tel"], [role="dialog"] input[type="tel"], input[placeholder*="mobile number"]').first();
    this.sendOtpButton = page.locator('button.cancel-button, button:has-text("Send OTP")').first();

    // Validation & Error Locators
    this.phoneMismatchError = page.locator(':has-text("The phone number you entered does not match our records.")').first();
    this.invalidOtpToast = page.locator(':has-text("Invalid OTP"), [role="alert"]:has-text("Invalid OTP")').first();

    // OTP Inputs
    this.otpBoxes = page.locator('.modal-container input[type="tel"], [role="dialog"] input[type="tel"]');
    this.verifyOtpButton = page.locator('button:has-text("Verify OTP")').first();
    this.resendOtpLink = page.locator(':text("Resend OTP"), button:has-text("Resend OTP"), a:has-text("Resend OTP")').first();
    this.resendTimerText = page.locator(':text("Resend in")').first();

    // Confirmation Popup Dialog (Image 3)
    this.confirmDialog = page.locator('[role="dialog"], .MuiDialog-root').filter({ hasText: /If you cancel your membership/i }).last();
    this.confirmButton = page.locator('button:has-text("Confirm")').first();
    this.cancelConfirmButton = page.locator('button:has-text("Cancel")').first();

    // Success Popup Dialog (Image 4)
    this.successDialog = page.locator('[role="dialog"], .MuiDialog-root').filter({ hasText: /Success!/i }).last();
    this.successHeading = page.locator(':has-text("Success!")').first();
    this.successMessage = page.locator(':has-text("Your request has been sent. Please wait for admin\'s response.")').first();

    // Already Requested Dialog (Image 5)
    this.alreadyRequestedBanner = page.locator(':has-text("Cancellation has already been requested. Please wait for confirmation.")').first();
  }

  /**
   * Checks whether the Cancel Membership modal is currently visible.
   */
  async isModalVisible(): Promise<boolean> {
    try {
      await this.container.waitFor({ state: 'visible', timeout: 5000 });
      return true;
    } catch {
      return false;
    }
  }

  /**
   * Asserts the modal and all its expected initial fields are loaded.
   */
  async assertModalLoaded(): Promise<void> {
    await expect(this.container).toBeVisible({ timeout: 10000 });
    await expect(this.title).toBeVisible();
    await expect(this.reasonTextarea).toBeVisible();
    await expect(this.mobileInput).toBeVisible();
    await expect(this.sendOtpButton).toBeVisible();
    console.log('[CancelMembershipModal] Modal loaded with all required form controls.');
  }

  /**
   * Enters cancellation reason.
   */
  async enterReason(reason: string): Promise<void> {
    console.log(`[CancelMembershipModal] Entering cancellation reason: "${reason}"`);
    await this.reasonTextarea.click();
    await this.reasonTextarea.fill(reason);
  }

  /**
   * Enters the confirmation mobile number.
   */
  async enterMobileNumber(phone: string): Promise<void> {
    console.log(`[CancelMembershipModal] Entering confirmation phone: "${phone}"`);
    await this.mobileInput.click();
    await this.mobileInput.fill('');
    await this.mobileInput.fill(phone);
    await this.mobileInput.blur();
  }

  /**
   * Negative Phone Test:
   * Enters a wrong mobile number and asserts that the mismatch error message is displayed
   * and Send OTP button remains disabled.
   */
  async verifyPhoneMismatchError(wrongPhone: string): Promise<void> {
    console.log(`[CancelMembershipModal] Negative Test: Testing phone mismatch with invalid phone "${wrongPhone}"...`);
    await this.enterMobileNumber(wrongPhone);
    await this.page.waitForTimeout(500);

    await expect(this.phoneMismatchError).toBeVisible({ timeout: 5000 });
    const errorText = await this.phoneMismatchError.innerText();
    console.log(`[CancelMembershipModal] ✓ Verified phone mismatch error message: "${errorText.trim()}"`);
    expect(errorText).toContain('The phone number you entered does not match our records.');

    // Assert Send OTP button is disabled
    const isSendOtpEnabled = await this.sendOtpButton.isEnabled();
    console.log(`[CancelMembershipModal] Send OTP enabled state with mismatched phone: ${isSendOtpEnabled}`);
    expect(isSendOtpEnabled, 'Send OTP should be disabled when phone number mismatches').toBeFalsy();
    await this.captureScreenshot('cancel_phone_mismatch_error');
  }

  /**
   * Clicks Send OTP and waits for OTP inputs.
   */
  async clickSendOtp(): Promise<number> {
    const triggerTime = Date.now();
    console.log('[CancelMembershipModal] Clicking Send OTP button...');
    await this.sendOtpButton.click();
    await this.verifyOtpButton.waitFor({ state: 'visible', timeout: 10000 });
    console.log('[CancelMembershipModal] ✓ Send OTP clicked. OTP verification screen visible.');
    return triggerTime;
  }

  /**
   * Asserts that Reason field is disabled on the OTP verification screen.
   */
  async verifyReasonDisabledOnOtp(): Promise<void> {
    console.log('[CancelMembershipModal] Verifying Reason field is disabled on OTP screen...');
    await expect(this.reasonTextarea).toBeDisabled({ timeout: 5000 });
    console.log('[CancelMembershipModal] ✓ Verified: Reason textarea is disabled as expected.');
  }

  /**
   * Clears any entered OTP digits from boxes.
   */
  async clearOtp(): Promise<void> {
    const boxCount = await this.otpBoxes.count();
    for (let i = 0; i < boxCount; i++) {
      await this.otpBoxes.nth(i).click();
      await this.otpBoxes.nth(i).press('Backspace');
      await this.otpBoxes.nth(i).fill('');
    }
  }

  /**
   * Enters 6-digit cancellation OTP.
   */
  async enterOtp(otp: string): Promise<void> {
    console.log(`[CancelMembershipModal] Entering OTP into modal boxes: ${otp}`);
    const boxCount = await this.otpBoxes.count();
    for (let i = 0; i < Math.min(boxCount, otp.length); i++) {
      await this.otpBoxes.nth(i).click();
      await this.otpBoxes.nth(i).fill('');
      await this.otpBoxes.nth(i).pressSequentially(otp[i], { delay: 40 });
    }
  }

  /**
   * Negative OTP Test:
   * Enters an invalid OTP, clicks Verify OTP, and asserts the "Invalid OTP." error toast.
   */
  async verifyInvalidOtpError(wrongOtp: string = '123459'): Promise<void> {
    console.log(`[CancelMembershipModal] Negative Test: Testing invalid OTP "${wrongOtp}"...`);
    await this.clearOtp();
    await this.enterOtp(wrongOtp);
    await this.page.waitForTimeout(400);

    console.log('[CancelMembershipModal] Clicking Verify OTP with wrong OTP...');
    await this.verifyOtpButton.click();

    // Assert Invalid OTP toast appears
    await expect(this.invalidOtpToast).toBeVisible({ timeout: 7000 });
    const toastText = await this.invalidOtpToast.innerText();
    console.log(`[CancelMembershipModal] ✓ Captured expected error toast: "${toastText.trim()}"`);
    expect(toastText).toContain('Invalid OTP');
    await this.captureScreenshot('cancel_invalid_otp_error');
  }

  /**
   * Waits for the resend countdown timer to expire and clicks "Resend OTP".
   * Returns the new trigger timestamp if clicked, or 0 if falling back to initial OTP.
   */
  async clickResendOtp(): Promise<number> {
    console.log('[CancelMembershipModal] Waiting for countdown timer to complete for Resend OTP...');
    const resendLink = this.page.locator('.modal-container :text("Resend OTP"), [role="dialog"] :text("Resend OTP"), button:has-text("Resend OTP"), a:has-text("Resend OTP")').first();
    
    // Wait for "Resend OTP" to appear after countdown (max 18 seconds)
    try {
      await resendLink.waitFor({ state: 'visible', timeout: 18000 });
      console.log('[CancelMembershipModal] "Resend OTP" link is now visible and active.');
      const triggerTime = Date.now();
      await resendLink.click();
      console.log('[CancelMembershipModal] ✓ Clicked "Resend OTP" successfully.');
      await this.page.waitForTimeout(2000);
      return triggerTime;
    } catch {
      console.log('[CancelMembershipModal] Note: Resend OTP countdown did not complete in time; using initial OTP.');
      return 0;
    }
  }

  /**
   * Clicks Verify OTP to proceed to confirmation popup.
   */
  async clickVerifyOtp(): Promise<void> {
    console.log('[CancelMembershipModal] Clicking Verify OTP...');
    await this.verifyOtpButton.click();
    await this.page.waitForTimeout(1500);
  }

  /**
   * Confirmation Popup Handling (Image 3):
   * Asserts the confirmation warning dialog is displayed and clicks "Confirm".
   */
  async confirmCancellation(): Promise<void> {
    console.log('[CancelMembershipModal] Verifying Confirmation warning dialog...');
    const confirmDialog = this.page.locator('[role="dialog"], .MuiDialog-root, .modal-container').filter({
      hasText: /If you cancel your membership, you will lose access/i
    }).last();

    await expect(confirmDialog).toBeVisible({ timeout: 10000 });
    const warningText = await confirmDialog.innerText();
    console.log(`[CancelMembershipModal] Confirmation warning text:\n"${warningText.trim()}"`);
    expect(warningText).toContain('If you cancel your membership, you will lose access to the dashboard');

    const confirmBtn = confirmDialog.locator('button:has-text("Confirm")').first();
    await expect(confirmBtn).toBeVisible();

    console.log('[CancelMembershipModal] Clicking "Confirm" button on confirmation popup...');
    await confirmBtn.click();
    await this.page.waitForTimeout(2000);
  }

  /**
   * Success Dialog Verification (Image 4):
   * Asserts the "Success! Your request has been sent..." dialog.
   */
  async assertSuccessDialog(): Promise<void> {
    console.log('[CancelMembershipModal] Verifying Success popup dialog...');
    const successDialog = this.page.locator('[role="dialog"], .MuiDialog-root, div').filter({
      hasText: /Success!/i
    }).last();

    await expect(successDialog).toBeVisible({ timeout: 10000 });
    const text = await successDialog.innerText();
    console.log(`[CancelMembershipModal] Success dialog text: "${text.trim()}"`);
    expect(text).toContain('Success!');
    expect(text).toContain('Your request has been sent. Please wait for admin');
    await this.captureScreenshot('cancel_request_success_dialog');

    // Allow dialog to settle and dismiss if close/OK exists
    await this.page.waitForTimeout(3000);
    const okBtn = successDialog.locator('button:has-text("OK"), button:has-text("Okay"), button:has-text("Close")').first();
    if (await okBtn.isVisible().catch(() => false)) {
      await okBtn.click();
    } else {
      // Click backdrop or escape to close
      await this.page.keyboard.press('Escape').catch(() => {});
    }
    await this.page.waitForTimeout(1000);
  }

  /**
   * Re-Attempt Check (Image 5):
   * Clicks Cancel Membership again on the dashboard and asserts that
   * "Cancellation has already been requested. Please wait for confirmation." is displayed.
   */
  async verifyAlreadyRequestedState(): Promise<void> {
    console.log('[CancelMembershipModal] Verifying duplicate cancellation attempt warning...');
    const cancelLink = this.page.locator('button:has-text("Cancel Membership"), :text("Cancel Membership")').first();
    await cancelLink.waitFor({ state: 'visible', timeout: 10000 });
    await cancelLink.click();
    await this.page.waitForTimeout(1500);

    await expect(this.alreadyRequestedBanner).toBeVisible({ timeout: 10000 });
    const bannerText = await this.alreadyRequestedBanner.innerText();
    console.log(`[CancelMembershipModal] ✓ Verified duplicate attempt banner: "${bannerText.trim()}"`);
    expect(bannerText).toContain('Cancellation has already been requested. Please wait for confirmation.');
    await this.captureScreenshot('cancel_already_requested_banner');

    // Close the dialog using X
    console.log('[CancelMembershipModal] Closing "Already Requested" modal...');
    const closeBtn = this.page.locator('.modal-container button.close-button, [role="dialog"] button:has-text("×"), [role="dialog"] button:has-text("✕"), [role="dialog"] button.close-button').first();
    if (await closeBtn.isVisible().catch(() => false)) {
      await closeBtn.click();
    } else {
      await this.page.keyboard.press('Escape').catch(() => {});
    }
    await this.page.waitForTimeout(1000);
    console.log('[CancelMembershipModal] ✓ Re-attempt validation completed cleanly.');
  }

  /**
   * Clicks Close (×) button and asserts modal disappears.
   */
  async closeModal(): Promise<void> {
    await this.closeButton.click();
    await expect(this.container).toBeHidden({ timeout: 5000 });
    console.log('[CancelMembershipModal] Closed modal successfully.');
  }

  /**
   * Checks whether Send OTP button is disabled or enabled.
   */
  async isSendOtpEnabled(): Promise<boolean> {
    return await this.sendOtpButton.isEnabled();
  }
}
