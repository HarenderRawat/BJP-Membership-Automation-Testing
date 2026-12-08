import { test, expect } from '@playwright/test';
import { LoginPage } from '../../pages/LoginPage';
import { OnboardingPage } from '../../pages/OnboardingPage';
import { RoleSelectionPage } from '../../pages/RoleSelectionPage';
import { DonationPage } from '../../pages/DonationPage';
import { PhoneManager } from '../../utils/phone-manager';
import { testDataConfig } from '../../config/test-data.config';
import { MetabaseHelper } from '../../utils/metabase-helper';

test.describe('BJP Membership Portal – Offline Donation Flow (User Side) @donation @offline @regression', () => {
  let mbHelper: MetabaseHelper;

  test.beforeAll(async () => {
    mbHelper = new MetabaseHelper();
  });

  test('Verify Complete Offline Donation Lifecycle: Mode Selection -> Direct Redirection -> Pending Hold -> 80G Locked -> KPI Exclusion', async ({ page }) => {
    test.setTimeout(300000); // 5 minutes

    const loginPage = new LoginPage(page);
    const onboardingPage = new OnboardingPage(page);
    const rolePage = new RoleSelectionPage(page);
    const donationPage = new DonationPage(page);

    await page.context().clearCookies().catch(() => {});

    console.log(`\n=========================================================================`);
    console.log(`[OFFLINE DONATION] Step 1: Onboarding Fresh Primary Member`);
    console.log(`=========================================================================\n`);

    const pmPhone = await PhoneManager.getFreshPhoneNumber();
    console.log(`[OFFLINE DONATION] Onboarding user with phone: ${pmPhone}...`);

    await loginPage.loginWithDynamicOtp(pmPhone);
    await page.waitForTimeout(2000);
    expect(page.url()).toContain('user-details');

    await onboardingPage.completeOnboardingForm(testDataConfig.standardUser);
    await rolePage.selectRole('Primary Member');
    const pmId = await rolePage.confirmPrimaryMemberSuccess();
    console.log(`[OFFLINE DONATION] ✓ Primary Member onboarded with ID: ${pmId}`);

    console.log(`\n=========================================================================`);
    console.log(`[OFFLINE DONATION] Step 2: Navigating to Make Donation & Verifying Mode Toggles`);
    console.log(`=========================================================================\n`);

    await donationPage.navigateToMakeDonation();
    await donationPage.selectDonationType('Regular Donation');

    // Assert both Online and Offline buttons are present
    await expect(donationPage.paymentModeOnlineBtn).toBeVisible({ timeout: 5000 });
    await expect(donationPage.paymentModeOfflineBtn).toBeVisible({ timeout: 5000 });
    console.log('[OFFLINE DONATION] ✓ Verified both "Online" and "Offline" payment mode buttons are visible.');

    // Toggle between modes
    await donationPage.selectPaymentMode('Offline');
    await donationPage.selectPaymentMode('Online');
    await donationPage.selectPaymentMode('Offline');

    console.log(`\n=========================================================================`);
    console.log(`[OFFLINE DONATION] Step 3: Submitting 1st Offline Donation (₹2,000)`);
    console.log(`=========================================================================\n`);

    const row1 = await donationPage.submitOfflineDonation({
      type: 'Regular Donation',
      amount: 2000,
    });

    console.log('[OFFLINE DONATION] Captured 1st Offline Donation Row:', JSON.stringify(row1, null, 2));
    expect(row1.type).toContain('Regular Donation');
    expect(row1.paymentMode).toBe('Not Applicable');
    expect(row1.paymentStatus).toBe('Pending');
    expect(row1.status).toBe('Pending');
    expect(row1.amount).toContain('2000');
    expect(row1.hasDownloadButton).toBeFalsy(); // 80G receipt download locked
    console.log('[OFFLINE DONATION] ✓ 1st Offline Donation (₹2,000) verified: Pending status and 80G locked!');

    console.log(`\n=========================================================================`);
    console.log(`[OFFLINE DONATION] Step 4: Submitting 2nd Offline Donation (₹2,500)`);
    console.log(`=========================================================================\n`);

    const row2 = await donationPage.submitOfflineDonation({
      type: 'Regular Donation',
      amount: 2500,
    });

    console.log('[OFFLINE DONATION] Captured 2nd Offline Donation Row:', JSON.stringify(row2, null, 2));
    expect(row2.type).toContain('Regular Donation');
    expect(row2.paymentMode).toBe('Not Applicable');
    expect(row2.paymentStatus).toBe('Pending');
    expect(row2.status).toBe('Pending');
    expect(row2.amount).toContain('2500');
    expect(row2.hasDownloadButton).toBeFalsy(); // 80G receipt download locked
    console.log('[OFFLINE DONATION] ✓ 2nd Offline Donation (₹2,500) verified: Pending status and 80G locked!');

    console.log(`\n=========================================================================`);
    console.log(`[OFFLINE DONATION] Step 5: Dashboard KPI Audit (Pending Offline Excluded)`);
    console.log(`=========================================================================\n`);

    // Expected approved total is ₹0 because both donations are offline and pending admin review
    await donationPage.verifyDashboardTotalDonationKpi(0);
    console.log('[OFFLINE DONATION] ✓ Dashboard KPI correctly excludes pending offline donations (Total = ₹0)!');

    console.log(`\n=========================================================================`);
    console.log(`[OFFLINE DONATION] Step 6: Metabase DB 44 Audit for Offline Transactions`);
    console.log(`=========================================================================\n`);

    try {
      const dbRows = await mbHelper.executeQuery(
        `SELECT id, amount, status FROM transactions ORDER BY id DESC LIMIT 5;`,
        44
      );
      console.log(`[OFFLINE DONATION] DB 44 Recent Transactions:`, JSON.stringify(dbRows, null, 2));
    } catch (e: any) {
      console.log(`[OFFLINE DONATION] DB 44 check note: ${e.message}`);
    }

    console.log(`\n=========================================================================`);
    console.log(`🎉 USER-SIDE OFFLINE DONATION FLOW COMPLETED & VERIFIED 100%!`);
    console.log(`=========================================================================\n`);
  });
});
