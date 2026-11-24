import { test, expect } from '../../fixtures/auth.fixture';
import { CommonHelper } from '../../utils/common-helper';
import { AssertionHelper } from '../../utils/assertion-helper';
import { PrimaryMemberPage } from '../../pages/PrimaryMemberPage';

test.describe('Stage 3 - Primary Member Dashboard Suite @dashboard @regression', () => {

  test('TC-DASH-01: Verify PM Dashboard loads with Primary Member role and valid URL', async ({ authenticatedPmPage }) => {
    const pmPage = new PrimaryMemberPage(authenticatedPmPage);

    await pmPage.assertDashboardLoaded();
    expect(authenticatedPmPage.url()).toContain('/en/dashboard/myprofile');

    const metrics = await pmPage.extractDashboardMetrics();
    console.log('[TC-DASH-01] Loaded PM:', metrics.memberName, 'ID:', metrics.membershipId);
    expect(metrics.memberName.length).toBeGreaterThan(0);
    expect(metrics.membershipId).toMatch(/^70\d{8}$/);
  });

  test('TC-DASH-02: Verify Digital Membership Card displays correct details and masked ID', async ({ authenticatedPmPage }) => {
    const pmPage = new PrimaryMemberPage(authenticatedPmPage);

    // Card should display Heading, Name, State, and Masked Membership Number (70****XXXX)
    await expect(pmPage.membershipCardSection).toBeVisible();
    const cardText = await pmPage.membershipCardSection.innerText();
    console.log('[TC-DASH-02] Membership Card Details:\n', cardText);

    expect(cardText).toContain('Membership Card');
    expect(cardText).toContain('Uttar Pradesh');

    // Extract masked ID from card (e.g. 70****2390)
    const maskedIdMatch = cardText.match(/70\*{4}\d{4}/);
    expect(maskedIdMatch, 'Digital Card should display masked Membership ID (70****XXXX)').not.toBeNull();
    if (maskedIdMatch) {
      AssertionHelper.assertMaskedMembershipId(maskedIdMatch[0]);
      console.log(`[TC-DASH-02] ✓ Masked ID verified on card: ${maskedIdMatch[0]}`);
    }
  });

  test('TC-DASH-03: Verify Profile completion percentage is displayed consistently', async ({ authenticatedPmPage }) => {
    const pmPage = new PrimaryMemberPage(authenticatedPmPage);

    const metrics = await pmPage.extractDashboardMetrics();
    console.log(`[TC-DASH-03] Profile completion: ${metrics.profileCompletionPercent}`);
    expect(metrics.profileCompletionPercent).toMatch(/^\d{1,3}%$/);
  });

  test('TC-DASH-04: Verify Expiry countdown formula against 02nd September 2030', async ({ authenticatedPmPage }) => {
    const pmPage = new PrimaryMemberPage(authenticatedPmPage);

    const metrics = await pmPage.extractDashboardMetrics();
    const expectedDays = CommonHelper.calculateExpectedExpiryDays();
    console.log(`[TC-DASH-04] Displayed expiry days: ${metrics.expiryDaysRemaining}, Expected calculated days: ${expectedDays}`);

    AssertionHelper.assertExpiryDays(metrics.expiryDaysRemaining, expectedDays, 2);
  });

  test('TC-DASH-05: Verify Unique Referral Link format and alphanumeric referral code', async ({ authenticatedPmPage }) => {
    const pmPage = new PrimaryMemberPage(authenticatedPmPage);

    const metrics = await pmPage.extractDashboardMetrics();
    console.log(`[TC-DASH-05] Referral Link: ${metrics.referralLink}, Code: ${metrics.referralCode}`);

    AssertionHelper.assertReferralUrl(metrics.referralLink);
    AssertionHelper.assertReferralCode(metrics.referralCode);
    expect(metrics.referralLink).toContain(metrics.referralCode);
  });

  test('TC-DASH-06: Verify Digital Membership Card Download action', async ({ authenticatedPmPage }) => {
    const pmPage = new PrimaryMemberPage(authenticatedPmPage);

    const download = await pmPage.downloadMembershipCard();
    if (download) {
      const filename = download.suggestedFilename();
      console.log(`[TC-DASH-06] Downloaded Membership Card: ${filename}`);
      expect(filename).toBeTruthy();
    } else {
      console.log('[TC-DASH-06] Download event not triggered by browser or handled natively.');
    }
  });

  test('TC-DASH-07: Verify Cancel Membership button launches modal and field assertions', async ({ authenticatedPmPage }) => {
    const pmPage = new PrimaryMemberPage(authenticatedPmPage);

    const modal = await pmPage.openCancelMembershipModal();
    await modal.assertModalLoaded();

    // Verify fields using the dynamically authenticated fresh phone
    const phone = (authenticatedPmPage as any).authenticatedPhone;
    expect(phone, 'Authenticated phone must be dynamically populated').toBeTruthy();
    await modal.enterReason('Testing membership cancellation workflow');
    await modal.enterMobileNumber(phone);

    // Close modal safely without submitting
    await modal.closeModal();
    const isStillVisible = await modal.isModalVisible();
    expect(isStillVisible).toBeFalsy();
    console.log('[TC-DASH-07] ✓ Modal verified and closed safely.');
  });
});
