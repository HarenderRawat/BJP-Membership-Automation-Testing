import { Page, Locator, expect } from '@playwright/test';
import { BasePage } from './BasePage';
import { otpHelper } from '../utils/otp-helper';
import { envConfig } from '../config/environment.config';

export class LoginPage extends BasePage {
  // Locators
  readonly phoneInput: Locator;
  readonly termsCheckbox: Locator;
  readonly sendOtpButton: Locator;
  readonly otpBoxes: Locator;
  readonly singleOtpInput: Locator;
  readonly verifyOtpButton: Locator;
  readonly resendOtpTimer: Locator;
  readonly errorMessage: Locator;

  constructor(page: Page) {
    super(page);
    this.phoneInput = page.locator('input[type="tel"], input.login-mobile-input').first();
    this.termsCheckbox = page.locator('#termCondition, input[type="checkbox"]').first();
    this.sendOtpButton = page.locator('button:has-text("Send OTP"), button.login-btn').first();
    this.otpBoxes = page.locator('.otp-input, input[placeholder="-"]');
    this.singleOtpInput = page.locator('input[placeholder*="OTP" i]').first();
    this.verifyOtpButton = page.locator('button:has-text("Verify OTP"), button.verify-otp-btn').first();
    this.resendOtpTimer = page.locator('.timer-class');
    this.errorMessage = page.locator('.error-text, .Mui-error, [role="alert"]');
  }

  /**
   * Enters phone number, accepts terms, and triggers Send OTP.
   * Returns epoch timestamp when Send OTP was clicked.
   */
  async submitPhoneForOtp(phone: string): Promise<number> {
    console.log(`[LoginPage] Entering mobile number: ${phone}`);
    await this.phoneInput.waitFor({ state: 'visible', timeout: 20000 });
    await this.phoneInput.click();
    await this.phoneInput.fill('');
    await this.phoneInput.pressSequentially(phone, { delay: 40 });
    await this.phoneInput.blur();
    await this.page.waitForTimeout(500);

    if ((await this.termsCheckbox.count()) > 0) {
      const isChecked = await this.termsCheckbox.isChecked();
      if (!isChecked) {
        console.log('[LoginPage] Checking terms & conditions checkbox...');
        await this.termsCheckbox.check();
        await this.page.waitForTimeout(500);
      }
    }

    const triggerTimestamp = Date.now();
    console.log('[LoginPage] Clicking "Send OTP" button...');
    await this.sendOtpButton.click();

    // Verify OTP input screen appears; fallback to direct dispatch if needed
    const firstOtpBox = this.page.locator('input[placeholder="-"], input[aria-label*="OTP character 1"], input[placeholder*="OTP" i]').first();
    try {
      await firstOtpBox.waitFor({ state: 'visible', timeout: 5000 });
    } catch {
      console.log('[LoginPage] Retrying Send OTP via DOM dispatch...');
      await this.sendOtpButton.dispatchEvent('click');
      await firstOtpBox.waitFor({ state: 'visible', timeout: 10000 }).catch(() => {});
    }

    return triggerTimestamp;
  }

  /**
   * Fills a given 6-digit OTP into the input boxes.
   */
  async fillOtp(otp: string): Promise<void> {
    console.log(`[LoginPage] Entering 6-digit OTP: [${otp}]...`);

    // Ensure the OTP entry controls have rendered
    const firstBox = this.page.locator('input[placeholder="-"], input[aria-label*="OTP character 1"]').first();
    const singleInput = this.page.locator('input[placeholder*="OTP" i]').first();

    await Promise.race([
      firstBox.waitFor({ state: 'visible', timeout: 15000 }).catch(() => {}),
      singleInput.waitFor({ state: 'visible', timeout: 15000 }).catch(() => {}),
    ]);

    const boxCount = await this.otpBoxes.count();
    if (boxCount >= 6) {
      for (let i = 0; i < 6; i++) {
        await this.otpBoxes.nth(i).fill(otp[i]);
      }
    } else if (await singleInput.isVisible()) {
      await singleInput.fill(otp);
    } else {
      await this.page.keyboard.type(otp);
    }
    await this.page.waitForTimeout(600);
  }

  /**
   * Clicks Verify OTP button and waits for subsequent navigation.
   */
  async verifyOtp(): Promise<void> {
    console.log('[LoginPage] Clicking "Verify OTP" button...');
    await this.verifyOtpButton.click();
    await this.page.waitForURL(/user-details|dashboard|role/i, { timeout: 20000 }).catch(async () => {
      console.log('[LoginPage] Retrying Verify OTP click...');
      if (await this.verifyOtpButton.isVisible().catch(() => false)) {
        await this.verifyOtpButton.click({ force: true });
        await this.page.waitForURL(/user-details|dashboard|role/i, { timeout: 15000 }).catch(() => {});
      }
    });
    await this.page.waitForTimeout(2000);
  }

  /**
   * Complete high-level authentication flow:
   * Enters phone -> fetches dynamic OTP from Metabase -> fills OTP -> verifies.
   */
  async loginWithDynamicOtp(phone: string): Promise<string> {
    await this.page.context().clearCookies().catch(() => {});
    await this.page.evaluate(() => {
      try {
        localStorage.clear();
        sessionStorage.clear();
      } catch (e) {}
    }).catch(() => {});

    await this.navigateTo();
    await this.page.waitForTimeout(1000);

    // If still on authenticated page due to SPA cache, clear again and force reload
    if (this.page.url().includes('dashboard')) {
      await this.page.evaluate(() => {
        try {
          localStorage.clear();
          sessionStorage.clear();
        } catch (e) {}
      }).catch(() => {});
      await this.page.goto(this.page.url().split('/dashboard')[0] || envConfig.baseUrl, { waitUntil: 'domcontentloaded' });
    }

    const triggerTime = await this.submitPhoneForOtp(phone);
    const otp = await otpHelper.getLatestOtp(phone, triggerTime);
    await this.fillOtp(otp);
    await this.verifyOtp();
    return otp;
  }
}
