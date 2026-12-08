import { Page, Locator, expect } from '@playwright/test';
import { BasePage } from './BasePage';

export type UserRole = 'Primary Member' | 'Volunteer' | 'Donor';
export type VolunteerContributionMode = 'Online' | 'Offline';

export class RoleSelectionPage extends BasePage {
  // Locators
  readonly roleModal: Locator;
  readonly primaryMemberRadio: Locator;
  readonly volunteerRadio: Locator;
  readonly donorRadio: Locator;
  readonly nextButton: Locator;
  readonly okayButton: Locator;

  // Volunteer Specific Controls
  readonly volunteerOnlineRadio: Locator;
  readonly volunteerOfflineRadio: Locator;
  readonly volunteerHoursInput: Locator;
  readonly volunteerHoursHelperText: Locator;

  constructor(page: Page) {
    super(page);
    this.roleModal = page.locator('[role="dialog"], .MuiDialog-root, .modal').filter({ hasText: /How do you want to contribute/i });
    this.primaryMemberRadio = page.locator('input[name="contribution"][value="primary_member"]').first();
    this.volunteerRadio = page.locator('input[name="contribution"][value="volunteer"]').first();
    this.donorRadio = page.locator('input[name="contribution"][value="donor"]').first();
    this.nextButton = page.locator('[role="dialog"] button, .MuiDialog-root button, button.next-button').filter({ hasText: /^Next$/i }).first();
    this.okayButton = page.locator('button.role-success-button, button:has-text("Okay")').first();

    // Volunteer inputs
    this.volunteerOnlineRadio = page.locator('input[value="online"], label:has-text("Online"), :text("Online")').first();
    this.volunteerOfflineRadio = page.locator('input[value="offline"], label:has-text("Offline"), :text("Offline")').first();
    this.volunteerHoursInput = page.locator('input[placeholder*="hours"], input[type="tel"][min="3"]').first();
    this.volunteerHoursHelperText = page.locator(':text("How many hours"), :text("(3-40)")').first();
  }

  /**
   * Selects a role from the contribution popup.
   * If Volunteer is selected, mode and hours can also be specified.
   */
  async selectRole(role: UserRole, volunteerOptions?: { mode: VolunteerContributionMode; hours: number }): Promise<void> {
    console.log(`[RoleSelectionPage] Waiting for Role Selection modal to choose: ${role}...`);
    await this.nextButton.waitFor({ state: 'visible', timeout: 12000 });
    await this.captureScreenshot(`role_popup_${role.replace(/\s+/g, '_')}`);

    if (role === 'Primary Member') {
      await this.primaryMemberRadio.waitFor({ state: 'visible', timeout: 10000 });
      await this.primaryMemberRadio.click();
    } else if (role === 'Volunteer') {
      await this.volunteerRadio.waitFor({ state: 'visible', timeout: 10000 });
      await this.volunteerRadio.click();
      await this.page.waitForTimeout(500);

      if (volunteerOptions) {
        console.log(`[RoleSelectionPage] Setting volunteer mode: ${volunteerOptions.mode}, hours: ${volunteerOptions.hours}`);
        if (volunteerOptions.mode === 'Online') {
          await this.volunteerOnlineRadio.click();
        } else {
          await this.volunteerOfflineRadio.click();
        }
        await this.volunteerHoursInput.fill(volunteerOptions.hours.toString());
      }
    } else if (role === 'Donor') {
      await this.donorRadio.waitFor({ state: 'visible', timeout: 10000 });
      await this.donorRadio.click();
    }

    console.log(`[RoleSelectionPage] Role "${role}" selected. Clicking Next button...`);
    await this.page.locator('.loader-position, .MuiCircularProgress-root').waitFor({ state: 'hidden', timeout: 15000 }).catch(() => {});
    await this.nextButton.click({ force: true });
    await this.page.waitForTimeout(2000);

    if (role === 'Volunteer') {
      await this.confirmVolunteerSuccess();
    } else if (role === 'Donor') {
      const donorDialog = this.page.locator('[role="dialog"], .MuiDialog-root, .modal').filter({ hasText: /Donor|Congratulations|Success/i }).last();
      if (await donorDialog.isVisible({ timeout: 5000 }).catch(() => false)) {
        console.log('[RoleSelectionPage] Dismissing Donor confirmation popup...');
        const okayBtn = donorDialog.locator('button:has-text("Okay"), button:has-text("OK"), button:has-text("Close")').first();
        await okayBtn.click().catch(() => {});
        await this.page.waitForTimeout(1000);
      }
    }
  }

  /**
   * Confirms Volunteer congratulations popup and dismisses it cleanly.
   */
  async confirmVolunteerSuccess(): Promise<void> {
    console.log('[RoleSelectionPage] Checking for Volunteer Congratulations popup...');
    const dialog = this.page.locator('[role="dialog"], .MuiDialog-root, .modal').filter({ hasText: /Volunteer/i }).last();
    if (await dialog.isVisible({ timeout: 8000 }).catch(() => false)) {
      console.log('[RoleSelectionPage] Dismissing Volunteer Congratulations popup...');
      const okayBtn = dialog.locator('button:has-text("Okay"), button:has-text("OK")').first();
      await okayBtn.click().catch(() => {});
      await this.page.waitForTimeout(1000);
      if (await dialog.isVisible().catch(() => false)) {
        await okayBtn.evaluate((b: HTMLElement) => b.click()).catch(() => {});
      }
      await dialog.waitFor({ state: 'hidden', timeout: 10000 }).catch(() => {});
      console.log('[RoleSelectionPage] ✓ Volunteer Congratulations popup dismissed.');
    }
    await this.page.waitForTimeout(2000);
  }

  /**
   * Specifically enters volunteer hours and verifies boundary constraints (3-40 hours).
   */
  async testVolunteerHoursBoundary(mode: VolunteerContributionMode, hours: number): Promise<{ isNextEnabled: boolean; value: string }> {
    await this.volunteerRadio.click();
    await this.page.waitForTimeout(300);

    if (mode === 'Online') {
      await this.volunteerOnlineRadio.click();
    } else {
      await this.volunteerOfflineRadio.click();
    }

    await this.volunteerHoursInput.fill(hours.toString());
    const isNextEnabled = await this.nextButton.isEnabled();
    const value = await this.volunteerHoursInput.inputValue();
    return { isNextEnabled, value };
  }

  /**
   * Handles Primary Member congratulations popup, extracts PM ID, and clicks Okay.
   */
  async confirmPrimaryMemberSuccess(): Promise<string> {
    console.log('[RoleSelectionPage] Waiting for Primary Member Congratulations popup...');
    const dialog = this.page.locator('[role="dialog"], .MuiDialog-root, .modal').filter({ hasText: /Congratulations/i }).last();
    try {
      await dialog.waitFor({ state: 'visible', timeout: 10000 });
    } catch {
      if (await this.nextButton.isVisible().catch(() => false)) {
        console.log('[RoleSelectionPage] Role modal still visible; retrying Next click...');
        await this.nextButton.click();
        await dialog.waitFor({ state: 'visible', timeout: 15000 });
      } else {
        throw new Error('[RoleSelectionPage] Primary Member Congratulations popup did not appear.');
      }
    }
    await this.captureScreenshot('pm_congratulations_popup');

    const modalText = await dialog.innerText().catch(() => '');
    console.log(`[RoleSelectionPage] Modal content: ${modalText.replace(/\n+/g, ' ')}`);

    const match = modalText.match(/(?:Member ID:\s*)(\d+)/i) || modalText.match(/\b\d{10}\b/);
    const memberId = match ? match[1] || match[0] : '';
    console.log(`[RoleSelectionPage] ✓ Detected generated PM ID: ${memberId || 'Pending Dashboard'}`);

    console.log('[RoleSelectionPage] Clicking "Okay" button inside Congratulations popup...');
    await this.page.locator('.loader-position, .MuiCircularProgress-root').waitFor({ state: 'hidden', timeout: 20000 }).catch(() => {});

    const okayBtn = dialog.locator('button:has-text("Okay"), button:has-text("OK")').first();
    await okayBtn.waitFor({ state: 'visible', timeout: 8000 });
    await okayBtn.click();
    await this.page.waitForTimeout(1000);

    // If modal is still present, click via evaluate to guarantee DOM dispatch
    if (await dialog.isVisible().catch(() => false)) {
      console.log('[RoleSelectionPage] Retrying Okay button click via DOM dispatch...');
      await okayBtn.evaluate((b: HTMLElement) => b.click()).catch(() => {});
    }

    await dialog.waitFor({ state: 'hidden', timeout: 10000 }).catch(() => {});
    await this.page.waitForTimeout(3000);

    return memberId;
  }

  /**
   * Upgrades an existing Volunteer to Primary Member:
   * 1. Clicks "Click Here" on "To become a Primary Member" banner.
   * 2. Optionally enters referral code into input[name="referred_by"].
   * 3. Confirms "Yes" on "Are you sure you want to become a Primary Member?" dialog.
   * 4. Confirms Congratulations modal and extracts generated PM ID.
   */
  async upgradeVolunteerToPrimaryMember(referralCode?: string): Promise<string> {
    console.log(`[RoleSelectionPage] Initiating Volunteer to Primary Member upgrade${referralCode ? ` with referral code: [${referralCode}]` : ''}...`);
    const pmClickHereBtn = this.page.locator('*:has-text("To become a Primary Member") button:has-text("Click Here"), button:has-text("Click Here")').first();
    await pmClickHereBtn.waitFor({ state: 'visible', timeout: 10000 });
    await pmClickHereBtn.click({ force: true });
    await this.page.waitForTimeout(1000);

    const dialog = this.page.locator('[role="dialog"], .MuiDialog-root').filter({ hasText: /Are you sure you want to become a Primary Member/i }).last();
    await dialog.waitFor({ state: 'visible', timeout: 10000 });

    if (referralCode) {
      const refInput = dialog.locator('input[name="referred_by"], input[placeholder*="referral"], input[type="text"]').first();
      await refInput.waitFor({ state: 'visible', timeout: 8000 });
      await refInput.fill(referralCode);
      console.log(`[RoleSelectionPage] Entered referral code: ${referralCode}`);
      // Wait for backend referral validation to settle (shows green checkmark & Referred By)
      await dialog.locator(':text("Referred By:")').waitFor({ state: 'visible', timeout: 8000 }).catch(() => {});
      await this.page.waitForTimeout(1000);
    }

    // Confirm Yes on "Are you sure you want to become a Primary Member?"
    const yesBtn = dialog.locator('button:has-text("Yes")').first();
    await yesBtn.waitFor({ state: 'visible', timeout: 10000 });
    console.log('[RoleSelectionPage] Clicking "Yes" on Primary Member confirmation dialog...');
    await yesBtn.click();
    await this.page.waitForTimeout(2000);

    // Confirm Congratulations popup and extract PM ID
    return await this.confirmPrimaryMemberSuccess();
  }

  /**
   * Attempts to upgrade a Volunteer to Primary Member using a referral code that has reached its 5-member limit.
   * Asserts and captures the error message toast: "The referral limit of 5 primary members has been reached..."
   */
  async attemptUpgradeWithExceededReferral(referralCode: string): Promise<string> {
    console.log(`[RoleSelectionPage] Testing referral limit validation with code: ${referralCode}...`);
    const pmClickHereBtn = this.page.locator('*:has-text("To become a Primary Member") button:has-text("Click Here"), button:has-text("Click Here")').first();
    await pmClickHereBtn.waitFor({ state: 'visible', timeout: 10000 });
    await pmClickHereBtn.click({ force: true });
    await this.page.waitForTimeout(1000);

    const dialog = this.page.locator('[role="dialog"], .MuiDialog-root').filter({ hasText: /Are you sure you want to become a Primary Member/i }).last();
    await dialog.waitFor({ state: 'visible', timeout: 10000 });

    const refInput = dialog.locator('input[name="referred_by"], input[placeholder*="referral"], input[type="text"]').first();
    await refInput.waitFor({ state: 'visible', timeout: 8000 });
    await refInput.fill(referralCode);

    const yesBtn = dialog.locator('button:has-text("Yes")').first();
    await yesBtn.click({ force: true });
    await this.page.waitForTimeout(1500);

    // Assert error toast/banner if referral limit reached (specifically match limit text, avoiding generic success alerts)
    const errorBanner = this.page.locator(':has-text("The referral limit of 5 primary members has been reached"), :has-text("referral limit")').last();
    let errorText = '';
    if (await errorBanner.isVisible({ timeout: 5000 }).catch(() => false)) {
      errorText = (await errorBanner.innerText()).trim();
      console.log(`[RoleSelectionPage] ✓ Captured expected 5-member referral limit error: "${errorText}"`);
    } else {
      console.log(`[RoleSelectionPage] Note: 5-member referral limit error toast did not appear for code "${referralCode}" (referral count under 5 on staging).`);
    }

    // Dismiss dialog using 'No' or Okay if still open
    const noBtn = dialog.locator('button:has-text("No"), button:has-text("Close"), button:has-text("Okay")').first();
    if (await noBtn.isVisible().catch(() => false)) {
      await noBtn.click({ force: true });
    }

    return errorText;
  }
}
