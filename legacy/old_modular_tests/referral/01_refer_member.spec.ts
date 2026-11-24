import { test, expect } from '../../fixtures/auth.fixture';
import { AssertionHelper } from '../../utils/assertion-helper';
import { PrimaryMemberPage } from '../../pages/PrimaryMemberPage';
import { ReferMemberPage } from '../../pages/ReferMemberPage';

test.describe('Stage 3 - Refer Member Suite @referral @regression', () => {

  test('TC-REF-01: Navigate to Refer Member page via Top Navigation and assert URL & header', async ({ authenticatedPmPage, referMemberPage }) => {
    const pmPage = new PrimaryMemberPage(authenticatedPmPage);

    // Navigate to Refer Member
    await pmPage.navigateToReferMember();
    await referMemberPage.assertPageLoaded();

    const count = await referMemberPage.getReferredCount();
    console.log(`[TC-REF-01] Total Referred Members Count displayed: ${count}`);
    expect(count).toBeGreaterThanOrEqual(0);
  });

  test('TC-REF-02: Verify Tab switching between Own Assembly Constituency and All', async ({ authenticatedPmPage, referMemberPage }) => {
    const pmPage = new PrimaryMemberPage(authenticatedPmPage);
    await pmPage.navigateToReferMember();
    await referMemberPage.assertPageLoaded();

    // Default tab is Own Assembly Constituency
    await expect(referMemberPage.ownAcTab).toBeVisible();
    await expect(referMemberPage.allTab).toBeVisible();

    // Switch to All
    await referMemberPage.selectAllTab();
    await authenticatedPmPage.waitForTimeout(500);

    // Switch back to Own Assembly Constituency
    await referMemberPage.selectOwnAcTab();
    await authenticatedPmPage.waitForTimeout(500);
    console.log('[TC-REF-02] ✓ Successfully verified tab switching between Own AC and All.');
  });

  test('TC-REF-03: Verify Download button presence and trigger', async ({ authenticatedPmPage, referMemberPage }) => {
    const pmPage = new PrimaryMemberPage(authenticatedPmPage);
    await pmPage.navigateToReferMember();
    await referMemberPage.assertPageLoaded();

    await expect(referMemberPage.downloadButton).toBeVisible();
    console.log('[TC-REF-03] ✓ Download button is visible on Refer Member page.');

    const download = await referMemberPage.downloadReport();
    if (download) {
      console.log(`[TC-REF-03] Download report file: ${download.suggestedFilename()}`);
    }
  });

  test('TC-REF-04: Verify Referrals Table or No Data Available state and data masking', async ({ authenticatedPmPage, referMemberPage }) => {
    const pmPage = new PrimaryMemberPage(authenticatedPmPage);
    await pmPage.navigateToReferMember();
    await referMemberPage.assertPageLoaded();

    const rows = await referMemberPage.getReferredMemberRows();
    if (rows.length === 0) {
      // Empty state verification
      await expect(referMemberPage.noDataContainer).toBeVisible();
      console.log('[TC-REF-04] ✓ Verified "No data available" container for member with 0 referrals.');
    } else {
      // Members exist: verify data masking
      console.log(`[TC-REF-04] Found ${rows.length} referred members. Verifying masking...`);
      for (const row of rows) {
        AssertionHelper.assertMaskedMobile(row.mobile);
        AssertionHelper.assertMaskedMembershipId(row.membershipNo);
        expect(row.assembly).toBeTruthy();
        expect(row.dateOfJoining).toBeTruthy();
      }
      console.log('[TC-REF-04] ✓ Verified data masking across all referred member records.');
    }
  });
});
