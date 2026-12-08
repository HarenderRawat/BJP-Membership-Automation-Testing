import { Page, Locator, expect } from '@playwright/test';
import { BasePage } from './BasePage';
import { envConfig } from '../config/environment.config';
import { OTPHelper } from '../utils/otp-helper';

/**
 * Page Object Model for BJP Membership Admin Portal Authentication (/admin/login).
 * Handles phone entry, dynamic OTP retrieval from Metabase DB 54, and session readiness.
 */
export class AdminLoginPage extends BasePage {
  readonly phoneInput: Locator;
  readonly sendOtpButton: Locator;
  readonly otpInput: Locator;
  readonly loginButton: Locator;
  readonly adminHeaderTitle: Locator;

  constructor(page: Page) {
    super(page);
    this.phoneInput = page.locator('input[type="tel"], input[placeholder*="phone" i], input[placeholder*="mobile" i]').first();
    this.sendOtpButton = page.locator('button:has-text("Send OTP")').first();
    this.otpInput = page.locator('input[placeholder*="OTP" i], input[type="tel"], input[type="text"], input').last();
    this.loginButton = page.locator('button:has-text("Login"), button:has-text("Verify")').first();
    this.adminHeaderTitle = page.getByText('Lists of payments').first();
  }

  /**
   * Navigates to /admin/login and authenticates using dynamic OTP polled from Metabase DB 54.
   * Uses a timestamp fallback to guard against rapid consecutive admin logins where SMS timestamps overlap.
   */
  async loginAsAdmin(phone: string = '5111222999'): Promise<void> {
    const loginUrl = `${envConfig.adminUrl.replace(/\/+$/, '')}/login`;
    console.log(`[AdminLoginPage] Navigating to Admin Portal: ${loginUrl}`);
    await this.page.goto(loginUrl, {
      waitUntil: 'domcontentloaded',
      timeout: envConfig.browser.navigationTimeout,
    });
    await this.page.waitForTimeout(2000);

    // Already authenticated check
    if (this.page.url().includes('/admin/payments')) {
      console.log('[AdminLoginPage] Admin session already active at /admin/payments.');
      return;
    }

    await this.phoneInput.waitFor({ state: 'visible', timeout: 15000 });
    console.log(`[AdminLoginPage] Entering Admin mobile number: ${phone}`);
    await this.phoneInput.fill(phone);

    const triggerTime = Date.now();
    console.log('[AdminLoginPage] Clicking "Send OTP"...');
    await this.sendOtpButton.click();
    await this.page.waitForTimeout(3000);

    let otp = '';
    try {
      otp = await OTPHelper.getFreshOtp(phone, triggerTime, 8);
    } catch {
      console.log(`[AdminLoginPage] Rapid-retry timestamp fallback: retrieving latest OTP for ${phone}...`);
      otp = await OTPHelper.getFreshOtp(phone, 0, 5);
    }

    console.log(`[AdminLoginPage] Entering 6-digit Admin OTP: [${otp}]...`);
    await this.otpInput.waitFor({ state: 'visible', timeout: 10000 });
    await this.otpInput.fill(otp);

    console.log('[AdminLoginPage] Clicking "Login"...');
    await this.loginButton.click();

    await this.page.waitForURL(/admin\/payments/i, { timeout: 30000 });
    await this.page.waitForTimeout(3000);
    await expect(this.adminHeaderTitle).toBeVisible({ timeout: 15000 });
    console.log('[AdminLoginPage] ✓ Admin Portal authenticated and landed on /admin/payments.');
  }

  /**
   * Logs out from the Admin Portal via top-right Current User avatar -> "Sign Out"
   * and verifies redirection to /admin/login.
   */
  async logoutAsAdmin(): Promise<void> {
    console.log('[AdminLoginPage] Opening Current User menu to Sign Out...');
    const userAvatarBtn = this.page.locator('button[aria-label="Current User"], header button').last();
    await userAvatarBtn.click();

    const signOutBtn = this.page.locator('button:has-text("Sign Out"), [role="menuitem"]:has-text("Sign Out")').first();
    await signOutBtn.waitFor({ state: 'visible', timeout: 8000 });
    await signOutBtn.click();

    await this.page.waitForURL(/\/admin\/login/i, { timeout: 20000 });
    await expect(this.phoneInput).toBeVisible({ timeout: 10000 });
    console.log('[AdminLoginPage] ✓ Signed out cleanly and redirected to /admin/login.');
  }
}
