import { test, expect } from '../../fixtures/auth.fixture';
import { PrimaryMemberPage } from '../../pages/PrimaryMemberPage';
import { PersonalDetailsPage } from '../../pages/PersonalDetailsPage';
import { FamilyDetailsPage } from '../../pages/FamilyDetailsPage';
import { ContactDetailsPage } from '../../pages/ContactDetailsPage';
import { SocialDetailsPage } from '../../pages/SocialDetailsPage';

test.describe('Stage 4 - Profile Management Suite @profile @regression', () => {

  test('TC-PROF-01: Verify navigation to Profile page and Personal Details loaded', async ({ authenticatedPmPage, personalDetailsPage }) => {
    const pmPage = new PrimaryMemberPage(authenticatedPmPage);
    await pmPage.navigateToProfile();

    await personalDetailsPage.assertTabLoaded();
    expect(authenticatedPmPage.url()).toContain('/en/dashboard/update-profile');
  });

  test('TC-PROF-02: Verify 3-Update Limit badges for Name and Date of Birth', async ({ authenticatedPmPage, personalDetailsPage }) => {
    const pmPage = new PrimaryMemberPage(authenticatedPmPage);
    await pmPage.navigateToProfile();
    await personalDetailsPage.assertTabLoaded();

    const nameUpdates = await personalDetailsPage.getNameUpdatesLeft();
    const dobUpdates = await personalDetailsPage.getDobUpdatesLeft();

    console.log(`[TC-PROF-02] Name updates left: ${nameUpdates}, DOB updates left: ${dobUpdates}`);
    expect(nameUpdates, 'Name updates remaining should be between 1 and 3').toBeGreaterThanOrEqual(1);
    expect(nameUpdates, 'Name updates remaining should not exceed 3').toBeLessThanOrEqual(3);

    expect(dobUpdates, 'DOB updates remaining should be between 1 and 3').toBeGreaterThanOrEqual(1);
    expect(dobUpdates, 'DOB updates remaining should not exceed 3').toBeLessThanOrEqual(3);
  });

  test('TC-PROF-03: Verify Mobile Number and Referred By fields are strictly disabled', async ({ authenticatedPmPage, personalDetailsPage }) => {
    const pmPage = new PrimaryMemberPage(authenticatedPmPage);
    await pmPage.navigateToProfile();
    await personalDetailsPage.assertTabLoaded();

    await personalDetailsPage.assertDisabledFields();
  });

  test('TC-PROF-04: Verify Family Details tab and Add Member modal', async ({ authenticatedPmPage, familyDetailsPage }) => {
    const pmPage = new PrimaryMemberPage(authenticatedPmPage);
    await pmPage.navigateToProfile();

    // Click Family Details tab
    await authenticatedPmPage.locator(':text("Family Details"), :text("Family")').first().click();
    await authenticatedPmPage.waitForTimeout(1000);

    await familyDetailsPage.assertTabLoaded();
    await expect(familyDetailsPage.addMemberButton).toBeVisible();
    await expect(familyDetailsPage.nextButton).toBeVisible();

    // Open Add Member modal
    await familyDetailsPage.openAddMemberModal();
    await expect(familyDetailsPage.modalContainer).toBeVisible();
    console.log('[TC-PROF-04] ✓ Family Details and Add Member modal verified.');
  });

  test('TC-PROF-05: Verify Contact Details tab and disabled Parliamentary Constituency (PC)', async ({ authenticatedPmPage, contactDetailsPage }) => {
    const pmPage = new PrimaryMemberPage(authenticatedPmPage);
    await pmPage.navigateToProfile();

    // Click Contact Details tab
    await authenticatedPmPage.locator(':text("Contact Details"), :text("Contact")').first().click();
    await authenticatedPmPage.waitForTimeout(1000);

    await contactDetailsPage.assertTabLoaded();
    await contactDetailsPage.assertParliamentaryConstituencyAutofilled();
  });

  test('TC-PROF-06: Verify Social Details tab inputs and Return to Home navigation', async ({ authenticatedPmPage, socialDetailsPage }) => {
    const pmPage = new PrimaryMemberPage(authenticatedPmPage);
    await pmPage.navigateToProfile();

    // Click Social Details tab
    await authenticatedPmPage.locator(':text("Social Details"), :text("Social")').first().click();
    await authenticatedPmPage.waitForTimeout(1000);

    await socialDetailsPage.assertTabLoaded();

    // Fill social handles
    await socialDetailsPage.fillSocialHandles({
      whatsapp: '9876543210',
      facebook: 'https://facebook.com/testprofile',
      twitter: 'https://twitter.com/testprofile',
    });

    // Click Go to Home > and assert return to PM Dashboard
    await socialDetailsPage.clickGoToHome();
    expect(authenticatedPmPage.url()).toContain('/en/dashboard/myprofile');
    console.log('[TC-PROF-06] ✓ Returned to PM Dashboard successfully.');
  });
});
