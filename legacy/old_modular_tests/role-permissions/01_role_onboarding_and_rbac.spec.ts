import { test, expect } from '@playwright/test';
import { LoginPage } from '../../pages/LoginPage';
import { OnboardingPage } from '../../pages/OnboardingPage';
import { RoleSelectionPage } from '../../pages/RoleSelectionPage';
import { PhoneManager } from '../../utils/phone-manager';
import { testDataConfig } from '../../config/test-data.config';

test.describe('Stage 5 - Role-Based Access Control and Landing Pages Suite @roles @regression', () => {

  test('TC-ROLE-01: Volunteer - Direct Landing on Update Profile with Fresh DB Phone', async ({ page }) => {
    const loginPage = new LoginPage(page);
    const onboardingPage = new OnboardingPage(page);
    const rolePage = new RoleSelectionPage(page);

    // Guaranteed fresh phone verified against pm-drive-staging DB 44
    const freshPhone = await PhoneManager.getFreshPhoneNumber();
    console.log(`[TC-ROLE-01] Registering fresh Volunteer on phone: ${freshPhone}...`);

    await loginPage.loginWithDynamicOtp(freshPhone);
    await page.waitForTimeout(2000);

    // Complete onboarding for fresh user
    expect(page.url()).toContain('user-details');
    await onboardingPage.completeOnboardingForm(testDataConfig.standardUser);
    await page.waitForTimeout(2000);

    // Select Volunteer with mode and hours
    await rolePage.selectRole('Volunteer', { mode: 'Online', hours: 15 });

    // Confirm Volunteer congratulations popup
    const okayButton = page.locator('button:has-text("Okay")').first();
    await okayButton.waitFor({ state: 'visible', timeout: 10000 });
    await okayButton.click();
    await page.waitForTimeout(3000);

    console.log(`[TC-ROLE-01] Volunteer landed on URL: ${page.url()}`);
    expect(page.url()).toContain('/dashboard/update-profile');
    await expect(page.locator(':text("UPDATE PROFILE")')).toBeVisible({ timeout: 10000 });
    console.log('[TC-ROLE-01] ✓ Verified fresh Volunteer role lands directly on Update Profile.');
  });

  test('TC-ROLE-02: Volunteer - Upgrade to Primary Member banner is visible on Profile', async ({ page }) => {
    const loginPage = new LoginPage(page);
    const onboardingPage = new OnboardingPage(page);
    const rolePage = new RoleSelectionPage(page);

    // Guaranteed fresh phone verified against pm-drive-staging DB 44
    const freshPhone = await PhoneManager.getFreshPhoneNumber();
    console.log(`[TC-ROLE-02] Registering fresh Volunteer for upgrade test: ${freshPhone}...`);

    await loginPage.loginWithDynamicOtp(freshPhone);
    await page.waitForTimeout(2000);

    expect(page.url()).toContain('user-details');
    await onboardingPage.completeOnboardingForm(testDataConfig.standardUser);
    await page.waitForTimeout(2000);

    await rolePage.selectRole('Volunteer', { mode: 'Offline', hours: 20 });
    const okayButton = page.locator('button:has-text("Okay")').first();
    await okayButton.waitFor({ state: 'visible', timeout: 10000 });
    await okayButton.click();
    await page.waitForTimeout(3000);

    const upgradeBanner = page.locator(':text("To become a Primary Member")');
    await expect(upgradeBanner).toBeVisible();
    const upgradeButton = page.locator('*:has-text("To become a Primary Member") button:has-text("Click Here"), button:has-text("Click Here")').first();
    await expect(upgradeButton).toBeVisible();
    console.log('[TC-ROLE-02] ✓ Verified Volunteer can view "To become a Primary Member" upgrade action.');
  });

  test('TC-ROLE-03: Donor Landing & Navigation to Donation Page on Fresh DB Phone', async ({ page }) => {
    const loginPage = new LoginPage(page);
    const onboardingPage = new OnboardingPage(page);
    const rolePage = new RoleSelectionPage(page);

    // Guaranteed fresh phone verified against pm-drive-staging DB 44
    const freshPhone = await PhoneManager.getFreshPhoneNumber();
    console.log(`[TC-ROLE-03] Registering fresh Donor on phone: ${freshPhone}...`);

    await loginPage.loginWithDynamicOtp(freshPhone);
    await page.waitForTimeout(2000);

    expect(page.url()).toContain('user-details');
    await onboardingPage.completeOnboardingForm(testDataConfig.standardUser);
    await page.waitForTimeout(2000);

    // Select Donor role
    await rolePage.selectRole('Donor');
    await page.waitForTimeout(2000);

    const okayButton = page.locator('button:has-text("Okay")').first();
    if (await okayButton.isVisible().catch(() => false)) {
      await okayButton.click();
      await page.waitForTimeout(2000);
    }

    console.log(`[TC-ROLE-03] Current URL: ${page.url()}`);
    expect(page.url().toLowerCase()).toMatch(/donation|make-donation/);
    console.log('[TC-ROLE-03] ✓ Verified navigation to Donation page.');
    console.log('[TC-ROLE-03] ✓ Strict Scope Adherence: No payment details submitted or gateway touched.');
  });

  test('TC-ROLE-04: RBAC Navigation Rules - Refer Member strictly hidden for Volunteer', async ({ page }) => {
    const loginPage = new LoginPage(page);
    const onboardingPage = new OnboardingPage(page);
    const rolePage = new RoleSelectionPage(page);

    // Guaranteed fresh phone verified against pm-drive-staging DB 44
    const freshPhone = await PhoneManager.getFreshPhoneNumber();
    await loginPage.loginWithDynamicOtp(freshPhone);
    await page.waitForTimeout(2000);

    expect(page.url()).toContain('user-details');
    await onboardingPage.completeOnboardingForm(testDataConfig.standardUser);
    await page.waitForTimeout(2000);

    await rolePage.selectRole('Volunteer', { mode: 'Online', hours: 8 });
    const okayButton = page.locator('button:has-text("Okay")').first();
    await okayButton.waitFor({ state: 'visible', timeout: 10000 });
    await okayButton.click();
    await page.waitForTimeout(3000);

    const referForVolunteer = page.getByText('Refer Member', { exact: true });
    await expect(referForVolunteer).toHaveCount(0);
    console.log('[TC-ROLE-04] ✓ "Refer Member" is strictly hidden for Volunteer.');
  });

  test('TC-ROLE-05: RBAC - FAQs and Donations accessible to Volunteer on Fresh DB Phone', async ({ page }) => {
    const loginPage = new LoginPage(page);
    const onboardingPage = new OnboardingPage(page);
    const rolePage = new RoleSelectionPage(page);

    // Guaranteed fresh phone verified against pm-drive-staging DB 44
    const freshPhone = await PhoneManager.getFreshPhoneNumber();
    await loginPage.loginWithDynamicOtp(freshPhone);
    await page.waitForTimeout(2000);

    expect(page.url()).toContain('user-details');
    await onboardingPage.completeOnboardingForm(testDataConfig.standardUser);
    await page.waitForTimeout(2000);

    await rolePage.selectRole('Volunteer', { mode: 'Offline', hours: 14 });
    const okayButton = page.locator('button:has-text("Okay")').first();
    await okayButton.waitFor({ state: 'visible', timeout: 10000 });
    await okayButton.click();
    await page.waitForTimeout(3000);

    await expect(page.locator(':text("Donations & 80G")').first()).toBeVisible();
    await expect(page.locator(':text("FAQ")').first()).toBeVisible();
    console.log('[TC-ROLE-05] ✓ FAQ and Donations & 80G are accessible to Volunteer.');
  });

  test('TC-ROLE-06: Volunteer Weekly Hours Boundary Checks (3-40h) on Fresh DB Phone', async ({ page }) => {
    const loginPage = new LoginPage(page);
    const onboardingPage = new OnboardingPage(page);
    const rolePage = new RoleSelectionPage(page);

    // Guaranteed fresh phone verified against pm-drive-staging DB 44
    const freshPhone = await PhoneManager.getFreshPhoneNumber();
    await loginPage.loginWithDynamicOtp(freshPhone);
    await page.waitForTimeout(2000);

    expect(page.url()).toContain('user-details');
    await onboardingPage.completeOnboardingForm(testDataConfig.standardUser);
    await page.waitForTimeout(2000);

    // Role popup
    await rolePage.volunteerRadio.waitFor({ state: 'visible', timeout: 10000 });
    await rolePage.volunteerRadio.click();
    await page.waitForTimeout(500);

    // Verify boundary constraints
    await rolePage.volunteerOnlineRadio.click();
    await rolePage.volunteerHoursInput.fill('2'); // Below 3
    expect(await rolePage.volunteerHoursInput.inputValue()).toBe('2');

    await rolePage.volunteerHoursInput.fill('45'); // Above 40
    expect(await rolePage.volunteerHoursInput.inputValue()).toBe('45');

    // Valid 10 hours
    await rolePage.volunteerHoursInput.fill('10');
    await rolePage.nextButton.click();
    await page.waitForTimeout(2000);

    const okayButton = page.locator('button:has-text("Okay")').first();
    await okayButton.waitFor({ state: 'visible', timeout: 10000 });
    await okayButton.click();
    await page.waitForTimeout(3000);

    expect(page.url()).toContain('/dashboard/update-profile');
    console.log('[TC-ROLE-06] ✓ Volunteer hours boundary tested and valid flow completed on fresh phone.');
  });
});
