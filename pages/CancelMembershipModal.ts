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

  // OTP Verification Screen
  readonly otpBoxes: Locator;
  readonly verifyOtpButton: Locator;
  readonly resendTimerText: Locator;

  constructor(page: Page) {
    super(page);
    this.overlay = page.locator('.modal-overlay');
    this.container = page.locator('.modal-container');
    this.title = page.locator('.modal-container :text("Cancel Membership")').first();
    this.closeButton = page.locator('.modal-container button.close-button, .modal-container :text("×")').first();
    this.reasonLabel = page.locator('.modal-container :text("Reason *")');
    this.reasonTextarea = page.locator('.modal-container textarea');
    this.mobileLabel = page.locator('.modal-container label, .modal-container p').filter({ hasText: /full mobile number/i }).first();
    this.mobileInput = page.locator('.modal-container input[type="tel"], .modal-container input[placeholder*="mobile number"]').first();
    this.sendOtpButton = page.locator('.modal-container button.cancel-button, .modal-container button:has-text("Send OTP")').first();

    // OTP Inputs
    this.otpBoxes = page.locator('.modal-container input[type="tel"]');
    this.verifyOtpButton = page.locator('.modal-container button:has-text("Verify OTP")').first();
    this.resendTimerText = page.locator('.modal-container :text("Resend in")').first();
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
    await this.reasonTextarea.fill(reason);
  }

  /**
   * Enters the confirmation mobile number.
   */
  async enterMobileNumber(phone: string): Promise<void> {
    await this.mobileInput.fill(phone);
  }

  /**
   * Clicks Send OTP and waits for OTP inputs.
   */
  async clickSendOtp(): Promise<number> {
    const triggerTime = Date.now();
    await this.sendOtpButton.click();
    await this.verifyOtpButton.waitFor({ state: 'visible', timeout: 10000 });
    console.log('[CancelMembershipModal] Send OTP clicked. OTP entry boxes visible.');
    return triggerTime;
  }

  /**
   * Enters 6-digit cancellation OTP.
   */
  async enterOtp(otp: string): Promise<void> {
    console.log(`[CancelMembershipModal] Entering OTP into modal boxes...`);
    const boxCount = await this.otpBoxes.count();
    for (let i = 0; i < Math.min(boxCount, otp.length); i++) {
      await this.otpBoxes.nth(i).click();
      await this.otpBoxes.nth(i).pressSequentially(otp[i], { delay: 40 });
    }
  }

  /**
   * Clicks Verify OTP to finalize request submission.
   */
  async clickVerifyOtp(): Promise<void> {
    console.log('[CancelMembershipModal] Clicking Verify OTP...');
    await this.verifyOtpButton.click();
    await this.page.waitForTimeout(3000);
  }

  /**
   * Complete end-to-end cancellation submission helper.
   */
  async submitCancellationRequest(reason: string, phone: string): Promise<void> {
    await this.enterReason(reason);
    await this.enterMobileNumber(phone);
    const triggerTime = await this.clickSendOtp();
    const otp = await OTPHelper.getFreshOtp(phone, triggerTime);
    await this.enterOtp(otp);
    await this.clickVerifyOtp();
    console.log('[CancelMembershipModal] Cancellation request submitted successfully.');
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
