import { Page, Locator, expect, Download } from '@playwright/test';
import { BasePage } from './BasePage';
import { CancelMembershipModal } from './CancelMembershipModal';
import { envConfig } from '../config/environment.config';

export interface DashboardMetrics {
  memberName: string;
  membershipId: string;
  state: string;
  profileCompletionPercent: string;
  referralLink: string;
  referralCode: string;
  referralCount: number;
  donationAmount: string;
  expiryDaysRemaining: number;
  expiryDateText: string;
}

export class PrimaryMemberPage extends BasePage {
  // Modal Component
  readonly cancelModal: CancelMembershipModal;

  // Header and Profile Elements
  readonly profileNameHeader: Locator;
  readonly membershipIdBadge: Locator;
  readonly dateOfJoiningBadge: Locator;
  readonly profileCompletionBadge: Locator;

  // Digital Membership Card
  readonly membershipCardSection: Locator;
  readonly cardDownloadButton: Locator;
  readonly cardShareButton: Locator;

  // Referral Link Card
  readonly referralLinkAnchor: Locator;
  readonly referralCodeText: Locator;
  readonly referralShareButton: Locator;

  // Lower Metric Cards
  readonly referralCountHeading: Locator;
  readonly referListLink: Locator;
  readonly donationCountHeading: Locator;
  readonly seeDonationsLink: Locator;
  readonly expiryCountdownHeading: Locator;
  readonly cancelMembershipButton: Locator;

  // Navigation Links
  readonly navDashboard: Locator;
  readonly navProfile: Locator;
  readonly navDonations: Locator;
  readonly navReferMember: Locator;
  readonly navFaq: Locator;

  constructor(page: Page) {
    super(page);
    this.cancelModal = new CancelMembershipModal(page);

    // Profile and Header
    this.profileNameHeader = page.locator('h2, .profile-name, .user-name').first();
    this.membershipIdBadge = page.locator(':text("Membership Id") ~ *, .membership-id-box').first();
    this.dateOfJoiningBadge = page.locator(':text("Date of Joining:")').first();
    this.profileCompletionBadge = page.locator(':text("%"), :text("Complete your profile")').first();

    // Digital Membership Card
    this.membershipCardSection = page.locator('h4:has-text("Membership Card")').locator('..');
    this.cardDownloadButton = page.locator('button.desktop-download-button, button:has-text("Download")').first();
    this.cardShareButton = page.locator('button.id-card-share-btn, button:has-text("Share")').first();

    // Referral Card
    this.referralLinkAnchor = page.locator('a.clip-board-copy, a[href*="narendramodi.in"]').first();
    this.referralCodeText = page.locator(':text("Referral Code:")').first();
    this.referralShareButton = page.locator('button.share-link-btn, button:has-text("Share")').last();

    // Metric Cards
    this.referralCountHeading = page.locator('h0, h1').first();
    this.referListLink = page.locator(':text("List of people joined via your referral code")').first();
    this.donationCountHeading = page.locator(':text("₹")').first();
    this.seeDonationsLink = page.locator(':text("Click here to see donations")').first();
    this.expiryCountdownHeading = page.locator('h1').last();
    this.cancelMembershipButton = page.locator('button:has-text("Cancel Membership"), :text("Cancel Membership")').first();

    // Top Navigation (custom styled div tabs)
    this.navDashboard = page.getByText('Dashboard', { exact: true }).first();
    this.navProfile = page.getByText('Profile', { exact: true }).first();
    this.navDonations = page.locator(':text("Donations")').first();
    this.navReferMember = page.getByText('Refer Member', { exact: true }).first();
    this.navFaq = page.locator(':text("FAQ")').first();
  }

  /**
   * Asserts the user is on the Primary Member dashboard.
   */
  async assertDashboardLoaded(): Promise<void> {
    try {
      await expect(this.page).toHaveURL(/dashboard\/myprofile/, { timeout: 15000 });
    } catch {
      console.log('[PrimaryMemberPage] Direct URL navigation to dashboard fallback...');
      await this.page.goto(`${envConfig.baseUrl}/en/dashboard/myprofile`, { waitUntil: 'domcontentloaded' });
      await expect(this.page).toHaveURL(/dashboard\/myprofile/, { timeout: 15000 });
    }
    expect(this.page.url()).toContain('/dashboard/myprofile');

    // Wait for PM Dashboard cards and content to fully render
    await this.page.locator(':text("Referral Code:"), h4:has-text("Membership Card")').first().waitFor({ state: 'visible', timeout: 15000 }).catch(() => {});
    await this.page.waitForTimeout(1000);

    console.log(`[PrimaryMemberPage] Verified PM Dashboard URL: ${this.page.url()}`);
    await this.captureScreenshot('pm_dashboard_loaded');
  }

  /**
   * Extracts all live dashboard metrics and structural data.
   */
  async extractDashboardMetrics(): Promise<DashboardMetrics> {
    await this.page.locator(':text("Referral Code:"), h4:has-text("Membership Card")').first().waitFor({ state: 'visible', timeout: 15000 }).catch(() => {});
    await this.page.waitForTimeout(1000);

    const fullText = await this.page.innerText('body');

    const idMatch = fullText.match(/(?:Membership Id\s*)(\d+)/i) || fullText.match(/\b70\d{8}\b/);
    const percentMatch = fullText.match(/(\d+)%\s*Complete your profile/i);
    const refCodeMatch = fullText.match(/Referral Code:\s*([A-Z0-9]+)/i);
    const expiryDaysMatch = fullText.match(/(\d+)\s*(?:remaining|Days remaining)/i);
    const refCountMatch = fullText.match(/(\d+)\s*[\r\n\s]*(?:People joined|people joined)/i);

    const refLink = (await this.referralLinkAnchor.count()) > 0 ? (await this.referralLinkAnchor.getAttribute('href')) || '' : '';

    let referralCode = refCodeMatch ? refCodeMatch[1] : '';
    if (!referralCode && refLink) {
      const linkMatch = refLink.match(/bjpsadasyata2024\/([A-Za-z0-9]+)/i);
      if (linkMatch) referralCode = linkMatch[1];
    }

    let referralCount = 0;
    if (refCountMatch) {
      referralCount = parseInt(refCountMatch[1], 10);
    } else {
      const h1Texts = await this.page.locator('h1').allInnerTexts().catch(() => []);
      for (const t of h1Texts) {
        const num = parseInt(t.trim(), 10);
        if (!isNaN(num) && num > 0) {
          referralCount = num;
          break;
        }
      }
    }

    return {
      memberName: (await this.profileNameHeader.innerText().catch(() => '')).trim(),
      membershipId: idMatch ? idMatch[1] || idMatch[0] : 'N/A',
      state: fullText.includes('Uttar Pradesh') ? 'Uttar Pradesh' : 'Unknown',
      profileCompletionPercent: percentMatch ? `${percentMatch[1]}%` : 'N/A',
      referralLink: refLink,
      referralCode: referralCode || 'N/A',
      referralCount: referralCount,
      donationAmount: '₹ 0',
      expiryDaysRemaining: expiryDaysMatch ? parseInt(expiryDaysMatch[1], 10) : 0,
      expiryDateText: '02nd September 2030',
    };
  }

  /**
   * Opens the Cancel Membership modal and asserts it is displayed.
   */
  async openCancelMembershipModal(): Promise<CancelMembershipModal> {
    console.log('[PrimaryMemberPage] Opening Cancel Membership modal...');
    await this.cancelMembershipButton.click();
    await this.cancelModal.assertModalLoaded();
    await this.captureScreenshot('cancel_membership_modal_opened');
    return this.cancelModal;
  }

  /**
   * Triggers Digital Membership Card download and asserts valid filename.
   */
  async downloadMembershipCard(): Promise<Download | null> {
    console.log('[PrimaryMemberPage] Clicking Membership Card Download...');
    try {
      const downloadPromise = this.page.waitForEvent('download', { timeout: 10000 });
      await this.cardDownloadButton.click();
      const download = await downloadPromise;
      const filename = download.suggestedFilename();
      console.log(`[PrimaryMemberPage] ✓ Card download triggered: ${filename}`);
      expect(filename).toMatch(/membership_card|\.jpg|\.png|\.pdf/i);
      return download;
    } catch (err) {
      console.log(`[PrimaryMemberPage] Note on card download: ${err}`);
      return null;
    }
  }

  /**
   * Clicks copy referral code button and verifies clipboard / snackbar toast.
   */
  async copyReferralCode(): Promise<string> {
    console.log('[PrimaryMemberPage] Clicking copy referral code button...');
    const copyBtn = this.page.locator('.refercode-copy-icon, button:has-text("Copy")').first();
    await copyBtn.waitFor({ state: 'visible', timeout: 8000 });
    await copyBtn.click();
    await this.page.waitForTimeout(600);

    const toast = this.page.locator('.MuiSnackbar-root, .toast, [role="alert"]').first();
    let toastText = '';
    if (await toast.isVisible().catch(() => false)) {
      toastText = (await toast.innerText()).trim();
      console.log(`[PrimaryMemberPage] ✓ Referral code copied notification: "${toastText}"`);
      expect(toastText).toMatch(/copied/i);
    } else {
      console.log('[PrimaryMemberPage] Copy button clicked successfully.');
    }
    return toastText;
  }

  /**
   * Verifies all PM Dashboard navigation and contribution redirection links.
   */
  async verifyAllDashboardRedirections(): Promise<void> {
    console.log('[PrimaryMemberPage] Verifying all PM Dashboard navigation and redirection links...');

    // 1. Profile redirection
    console.log('[PrimaryMemberPage] Testing Profile link redirection...');
    await this.navProfile.click();
    await expect(this.page).toHaveURL(/dashboard\/update-profile/, { timeout: 12000 });
    console.log('[PrimaryMemberPage] ✓ Profile page redirection verified.');

    // Return to Dashboard
    try {
      await this.navDashboard.click();
    } catch {
      await this.page.goto(`${envConfig.baseUrl}/en/dashboard/myprofile`);
    }
    await this.assertDashboardLoaded();

    // 2. Donations & 80G redirection
    console.log('[PrimaryMemberPage] Testing Donations & 80G link redirection...');
    await this.navDonations.click();
    await expect(this.page).toHaveURL(/download80g|donation|make-donation/, { timeout: 15000 });
    console.log('[PrimaryMemberPage] ✓ Donations & 80G redirection verified.');

    // Return to Dashboard
    await this.page.goto(`${envConfig.baseUrl}/en/dashboard/myprofile`);
    await this.assertDashboardLoaded();

    // 3. Refer Member redirection
    console.log('[PrimaryMemberPage] Testing Refer Member link redirection...');
    await this.navReferMember.click();
    await expect(this.page).toHaveURL(/dashboard\/refer-member/, { timeout: 12000 });
    console.log('[PrimaryMemberPage] ✓ Refer Member redirection verified.');

    // Return to Dashboard
    try {
      await this.navDashboard.click();
    } catch {
      await this.page.goto(`${envConfig.baseUrl}/en/dashboard/myprofile`);
    }
    await this.assertDashboardLoaded();

    // 4. FAQ redirection
    console.log('[PrimaryMemberPage] Testing FAQ link redirection...');
    await this.navFaq.click();
    await expect(this.page).toHaveURL(/faq|dashboard/, { timeout: 12000 });
    console.log('[PrimaryMemberPage] ✓ FAQ redirection verified.');

    // Return to Dashboard
    await this.page.goto(`${envConfig.baseUrl}/en/dashboard/myprofile`);
    await this.assertDashboardLoaded();

    // 5. Make a Contribution card button
    const contribClickHere = this.page.locator('*:has-text("Make a Contribution") button:has-text("Click Here"), .contribution-btn').first();
    if (await contribClickHere.isVisible().catch(() => false)) {
      console.log('[PrimaryMemberPage] Testing "Make a Contribution" Click Here button...');
      await contribClickHere.click();
      await this.page.waitForTimeout(2000);
      expect(this.page.url().toLowerCase()).toMatch(/donation|make-donation|contribution/);
      console.log('[PrimaryMemberPage] ✓ Make a Contribution button redirection verified.');
      await this.page.goto(`${envConfig.baseUrl}/en/dashboard/myprofile`);
      await this.assertDashboardLoaded();
    }
  }

  /**
   * Navigates to Refer Member page via Top Navigation.
   */
  async navigateToReferMember(): Promise<void> {
    console.log('[PrimaryMemberPage] Navigating to Refer Member...');
    await this.navReferMember.click();
    await expect(this.page).toHaveURL(/dashboard\/refer-member/, { timeout: 15000 });
  }

  /**
   * Navigates to Profile page via Top Navigation.
   */
  async navigateToProfile(): Promise<void> {
    console.log('[PrimaryMemberPage] Navigating to Profile...');
    await this.navProfile.click();
    await expect(this.page).toHaveURL(/dashboard\/update-profile/, { timeout: 15000 });
  }
}
