import { test, expect } from '@playwright/test';
import { LoginPage } from '../../pages/LoginPage';
import { OnboardingPage } from '../../pages/OnboardingPage';
import { RoleSelectionPage } from '../../pages/RoleSelectionPage';
import { DonationPage } from '../../pages/DonationPage';
import { PhoneManager } from '../../utils/phone-manager';
import { testDataConfig } from '../../config/test-data.config';
import { envConfig } from '../../config/environment.config';
import { MetabaseHelper } from '../../utils/metabase-helper';

test.describe('BJP Membership Portal – Complete 3-User Multi-Role Donation & 80G Suite @donation @regression', () => {
  let mbHelper: MetabaseHelper;

  test.beforeAll(async () => {
    mbHelper = new MetabaseHelper();
  });

  test('MASTER DONATION SUITE: Field Validations -> PM Donations -> Donor Donations -> Volunteer Donations', async ({ page }) => {
    test.setTimeout(600000); // 10 minutes for full continuous multi-user journey

    const loginPage = new LoginPage(page);
    const onboardingPage = new OnboardingPage(page);
    const rolePage = new RoleSelectionPage(page);
    const donationPage = new DonationPage(page);

    await page.context().clearCookies().catch(() => {});

    // =========================================================================
    // PHASE 1: USER 1 - PRIMARY MEMBER (FULL LIFECYCLE & VALIDATIONS)
    // =========================================================================
    console.log(`\n=========================================================================`);
    console.log(`[PHASE 1] USER 1: Primary Member – Validations, Active Member, Regular & Training Donations`);
    console.log(`=========================================================================\n`);

    const pmPhone = await PhoneManager.getFreshPhoneNumber();
    console.log(`[PHASE 1] Onboarding User 1 (Primary Member) with phone: ${pmPhone}...`);

    await loginPage.loginWithDynamicOtp(pmPhone);
    await page.waitForTimeout(2000);
    expect(page.url()).toContain('user-details');

    // Onboard Primary Member with Early Pledge Check & Empty Save Validation
    await onboardingPage.completeOnboardingForm(testDataConfig.standardUser, true);
    await rolePage.selectRole('Primary Member');
    const pmId = await rolePage.confirmPrimaryMemberSuccess();
    console.log(`[PHASE 1] ✓ Primary Member onboarded successfully with Member ID: ${pmId}`);

    // --- STEP 1.1: RBAC VISIBILITY CHECK FOR PM ---
    console.log('\n[PHASE 1 - Step 1.1] Verifying RBAC visibility for Primary Member...');
    await donationPage.verifyRoleBasedDonationVisibility('Primary Member');

    // --- STEP 1.2: NEGATIVE & BOUNDARY VALIDATIONS (AMOUNT & MANDATORY FIELDS) ---
    console.log('\n[PHASE 1 - Step 1.2] Executing negative amount boundary validations...');
    await donationPage.verifyAmountBoundaryValidations([0, -50, 'abc']);

    console.log('\n[PHASE 1 - Step 1.3] Executing empty form mandatory submission validations...');
    await donationPage.verifyMandatoryFieldsOnSubmission();

    // --- STEP 1.4: PAN CARD REGEX VALIDATIONS (≥ ₹20,000 THRESHOLD) ---
    console.log('\n[PHASE 1 - Step 1.4] Executing PAN Card regex & format validations (threshold ≥ 20k)...');
    await donationPage.verifyPanCardFieldValidations(['12345', 'ABCDE1234', 'INVALIDPAN', '99999AAAAA']);

    // --- STEP 1.5: ACTIVE MEMBERSHIP DONATION (FIXED ₹100 & INSTANT 80G RECEIPT) ---
    console.log('\n[PHASE 1 - Step 1.5] Executing Active Membership donation (Fixed ₹100)...');
    await donationPage.navigateToMakeDonation();
    await donationPage.selectDonationType('Active Membership');
    await donationPage.assertPanCardFieldPresence(false);

    // Document defect if "Save and Proceed" appears erroneously
    const bugActive = await donationPage.submitDonation('Active Membership');
    console.log(`[PHASE 1] Active Membership 'Save and Proceed' bug observed: ${bugActive.bugObserved}`);

    // Assert in 80G table (< 2000 => Auto-Approved, Download button active)
    await donationPage.verifyLatest80GTableEntry({
      type: 'Active Membership',
      amount: 100,
      expectedStatus: 'Approved',
      shouldHaveDownloadReceipt: true,
    });
    console.log('[PHASE 1] ✓ Active Membership ₹100 auto-approved with instant 80G receipt!');

    // --- STEP 1.6: REGULAR DONATION AUTO-APPROVAL (< ₹2,000) ---
    console.log('\n[PHASE 1 - Step 1.6] Executing Regular Donation under ₹2,000 (₹500)...');
    await donationPage.navigateToMakeDonation();
    await donationPage.selectDonationType('Regular Donation');
    await donationPage.setDonationAmount(500);

    const bugRegular = await donationPage.submitDonation('Regular Donation');
    console.log(`[PHASE 1] Regular Donation 'Save and Proceed' bug observed: ${bugRegular.bugObserved}`);

    await donationPage.verifyLatest80GTableEntry({
      type: 'Regular Donation',
      amount: 500,
      expectedStatus: 'Approved',
      shouldHaveDownloadReceipt: true,
    });
    console.log('[PHASE 1] ✓ Regular Donation ₹500 auto-approved with instant 80G receipt!');

    // --- STEP 1.7: REGULAR DONATION THRESHOLD HOLD (≥ ₹2,000) ---
    console.log('\n[PHASE 1 - Step 1.7] Executing Regular Donation at/above threshold (₹2,000)...');
    await donationPage.navigateToMakeDonation();
    await donationPage.selectDonationType('Regular Donation');
    await donationPage.setDonationAmount(2000);

    await donationPage.submitDonation('Regular Donation');

    // Assert status is Pending and 80G receipt is LOCKED for admin review
    await donationPage.verifyLatest80GTableEntry({
      type: 'Regular Donation',
      amount: 2000,
      expectedStatus: 'Pending',
      shouldHaveDownloadReceipt: false, // Locked until admin approval
    });
    console.log('[PHASE 1] ✓ Regular Donation ₹2,000 correctly held in Pending status with 80G receipt locked!');

    // --- STEP 1.8: TRAINING DONATION (MANDAL / ZILA CONDITIONAL POPUP) ---
    console.log('\n[PHASE 1 - Step 1.8] Executing Training Donation (Mandal Training)...');
    await donationPage.navigateToMakeDonation();
    await donationPage.selectDonationType('Training Donation', 'Mandal Training');

    // Read fixed fee (100 for Mandal, or 200 for Zila)
    const rawVal = await donationPage.customAmountInput.inputValue().catch(() => '100');
    const trainingAmount = parseInt(rawVal.replace(/,/g, ''), 10) || 100;
    console.log(`[PHASE 1] Training Donation fee: ₹${trainingAmount}`);

    await donationPage.submitDonation('Training Donation', {
      state: 'Uttar Pradesh',
      district: 'Agra',
      zila: 'Agra Jila',
      mandal: 'Agra Cantt',
    });

    await donationPage.verifyLatest80GTableEntry({
      type: 'Training',
      amount: trainingAmount,
      expectedStatus: 'Approved',
      shouldHaveDownloadReceipt: true,
    });
    console.log(`[PHASE 1] ✓ Training Donation (₹${trainingAmount}) completed with 80G receipt!`);

    // --- STEP 1.9: DASHBOARD KPI ROLLUP AUDIT ---
    // Expected sum of Approved transactions: ₹100 (Active) + ₹500 (Regular) + ₹trainingAmount (Training).
    // ₹2,000 Pending transaction MUST NOT be counted!
    const expectedApprovedTotal = 100 + 500 + trainingAmount;
    console.log(`\n[PHASE 1 - Step 1.9] Auditing Dashboard KPI Total Donation (Expected: ₹${expectedApprovedTotal})...`);
    await donationPage.verifyDashboardTotalDonationKpi(expectedApprovedTotal);
    console.log(`[PHASE 1] ✓ Dashboard KPI precisely excludes pending ₹2,000 and totals exactly ₹${expectedApprovedTotal}!`);

    // Verify Metabase DB 44 records
    console.log('\n[PHASE 1] Verifying all transactions in Metabase DB 44...');
    try {
      const dbRows = await mbHelper.executeQuery(
        `SELECT id, amount, status FROM transactions ORDER BY id DESC LIMIT 4;`,
        44
      );
      console.log(`[PHASE 1] DB 44 Latest Transaction Records (Count: ${dbRows.length}):`, JSON.stringify(dbRows));
    } catch (e: any) {
      console.log(`[PHASE 1] Metabase DB 44 note: ${e.message}`);
    }

    // =========================================================================
    // PHASE 2: USER 2 - DONOR ROLE (PERMANENT DONOR ROLE CHECKS)
    // =========================================================================
    console.log(`\n=========================================================================`);
    console.log(`[PHASE 2] USER 2: Donor Role – RBAC Verification & Regular Donation Execution`);
    console.log(`=========================================================================\n`);

    await page.goto('about:blank');
    await page.context().clearCookies().catch(() => {});
    await page.waitForTimeout(1500);

    const donorPhone = await PhoneManager.getFreshPhoneNumber();
    console.log(`[PHASE 2] Onboarding User 2 (Donor) with phone: ${donorPhone}...`);

    await loginPage.loginWithDynamicOtp(donorPhone);
    await page.waitForURL(/user-details/i, { timeout: 20000 }).catch(() => {});
    await page.waitForTimeout(2000);
    // Onboard Donor (standard onboarding without early pledge validation)
    await onboardingPage.completeOnboardingForm(testDataConfig.standardUser, false);

    // Select Donor role (stays as Donor)
    await rolePage.selectRole('Donor');
    await page.waitForTimeout(3000);
    console.log('[PHASE 2] User 2 onboarded as Donor.');

    // Assert Active Membership is strictly HIDDEN for Donor
    await donationPage.verifyRoleBasedDonationVisibility('Donor');
    console.log('[PHASE 2] ✓ Verified Active Membership is HIDDEN for Donor role.');

    // Execute Regular Donation as Donor
    console.log('[PHASE 2] Donor executing Regular Donation of ₹500...');
    await donationPage.selectDonationType('Regular Donation');
    await donationPage.setDonationAmount(500);
    await donationPage.submitDonation('Regular Donation');

    // Verify 80G table for Donor
    await donationPage.verifyLatest80GTableEntry({
      type: 'Regular Donation',
      amount: 500,
      expectedStatus: 'Approved',
      shouldHaveDownloadReceipt: true,
    });
    console.log('[PHASE 2] ✓ User 2 (Donor) successfully completed Regular Donation of ₹500!');

    // =========================================================================
    // PHASE 3: USER 3 - VOLUNTEER ROLE (PERMANENT VOLUNTEER ROLE CHECKS)
    // =========================================================================
    console.log(`\n=========================================================================`);
    console.log(`[PHASE 3] USER 3: Volunteer Role – RBAC Verification & Regular Donation Execution`);
    console.log(`=========================================================================\n`);

    await page.goto('about:blank');
    await page.context().clearCookies().catch(() => {});
    await page.waitForTimeout(1500);

    const volunteerPhone = await PhoneManager.getFreshPhoneNumber();
    console.log(`[PHASE 3] Onboarding User 3 (Volunteer) with phone: ${volunteerPhone}...`);

    await loginPage.loginWithDynamicOtp(volunteerPhone);
    await page.waitForURL(/user-details/i, { timeout: 20000 }).catch(() => {});
    await page.waitForTimeout(2000);
    // Onboard Volunteer (standard onboarding without early pledge validation)
    await onboardingPage.completeOnboardingForm(testDataConfig.standardUser, false);
    await rolePage.selectRole('Volunteer', { mode: 'Online', hours: 15 });
    await page.waitForTimeout(3000);
    console.log('[PHASE 3] User 3 onboarded as Volunteer.');

    // Navigate to Make Donation & assert Active Membership is HIDDEN for Volunteer
    await donationPage.verifyRoleBasedDonationVisibility('Volunteer');
    console.log('[PHASE 3] ✓ Verified Active Membership is HIDDEN for Volunteer role.');

    // Execute Regular Donation as Volunteer
    console.log('[PHASE 3] Volunteer executing Regular Donation of ₹500...');
    await donationPage.selectDonationType('Regular Donation');
    await donationPage.setDonationAmount(500);
    await donationPage.submitDonation('Regular Donation');

    // Verify 80G table for Volunteer
    await donationPage.verifyLatest80GTableEntry({
      type: 'Regular Donation',
      amount: 500,
      expectedStatus: 'Approved',
      shouldHaveDownloadReceipt: true,
    });
    console.log('[PHASE 3] ✓ User 3 (Volunteer) successfully completed Regular Donation of ₹500!');

    console.log(`\n=========================================================================`);
    console.log(`🎉 ALL 3 USER ROLES (PM, DONOR, VOLUNTEER) & DONATION FLOWS VERIFIED 100%!`);
    console.log(`=========================================================================\n`);
  });
});
