import { test as baseTest, Page } from '@playwright/test';
import { LoginPage } from '../pages/LoginPage';
import { OnboardingPage } from '../pages/OnboardingPage';
import { RoleSelectionPage } from '../pages/RoleSelectionPage';
import { PrimaryMemberPage } from '../pages/PrimaryMemberPage';
import { ReferMemberPage } from '../pages/ReferMemberPage';
import { CancelMembershipModal } from '../pages/CancelMembershipModal';
import { PersonalDetailsPage } from '../pages/PersonalDetailsPage';
import { FamilyDetailsPage } from '../pages/FamilyDetailsPage';
import { ContactDetailsPage } from '../pages/ContactDetailsPage';
import { SocialDetailsPage } from '../pages/SocialDetailsPage';
import { PhoneManager } from '../utils/phone-manager';
import { testDataConfig } from '../config/test-data.config';
import { envConfig } from '../config/environment.config';

export interface AuthenticatedUserSession {
  page: Page;
  phone: string;
  memberId: string;
}

export interface AuthFixtures {
  loginPage: LoginPage;
  onboardingPage: OnboardingPage;
  roleSelectionPage: RoleSelectionPage;
  primaryMemberPage: PrimaryMemberPage;
  referMemberPage: ReferMemberPage;
  cancelModal: CancelMembershipModal;
  personalDetailsPage: PersonalDetailsPage;
  familyDetailsPage: FamilyDetailsPage;
  contactDetailsPage: ContactDetailsPage;
  socialDetailsPage: SocialDetailsPage;
  authenticatedPmPage: Page;
}

export const test = baseTest.extend<AuthFixtures>({
  loginPage: async ({ page }, use) => {
    await use(new LoginPage(page));
  },

  onboardingPage: async ({ page }, use) => {
    await use(new OnboardingPage(page));
  },

  roleSelectionPage: async ({ page }, use) => {
    await use(new RoleSelectionPage(page));
  },

  primaryMemberPage: async ({ page }, use) => {
    await use(new PrimaryMemberPage(page));
  },

  referMemberPage: async ({ page }, use) => {
    await use(new ReferMemberPage(page));
  },

  cancelModal: async ({ page }, use) => {
    await use(new CancelMembershipModal(page));
  },

  personalDetailsPage: async ({ page }, use) => {
    await use(new PersonalDetailsPage(page));
  },

  familyDetailsPage: async ({ page }, use) => {
    await use(new FamilyDetailsPage(page));
  },

  contactDetailsPage: async ({ page }, use) => {
    await use(new ContactDetailsPage(page));
  },

  socialDetailsPage: async ({ page }, use) => {
    await use(new SocialDetailsPage(page));
  },

  /**
   * Pre-authenticated Primary Member session fixture.
   * ALWAYS allocates a GUARANTEED FRESH phone number verified against
   * Metabase pm-drive-staging (pm_users & primary_members) before login.
   */
  authenticatedPmPage: async ({ page }, use) => {
    console.log('[AuthFixture] Allocating guaranteed fresh unregistered phone for Primary Member session...');
    const pmPhone = await PhoneManager.getFreshPhoneNumber();
    console.log(`[AuthFixture] Selected fresh phone: ${pmPhone}`);

    const loginPage = new LoginPage(page);
    const onboardingPage = new OnboardingPage(page);
    const roleSelectionPage = new RoleSelectionPage(page);
    const pmPage = new PrimaryMemberPage(page);

    await loginPage.loginWithDynamicOtp(pmPhone);

    // Fresh unregistered number always routes to onboarding
    if (page.url().includes('user-details')) {
      console.log('[AuthFixture] New user profile detected. Completing onboarding...');
      await onboardingPage.completeOnboardingForm(testDataConfig.standardUser);
      await roleSelectionPage.selectRole('Primary Member');
      const memberId = await roleSelectionPage.confirmPrimaryMemberSuccess();
      (page as any).authenticatedMemberId = memberId;
    }

    (page as any).authenticatedPhone = pmPhone;

    // Ensure PM dashboard
    await pmPage.assertDashboardLoaded();
    console.log(`[AuthFixture] ✓ Fresh Primary Member session ready for phone ${pmPhone}.`);

    await use(page);
  },
});

export { expect } from '@playwright/test';
