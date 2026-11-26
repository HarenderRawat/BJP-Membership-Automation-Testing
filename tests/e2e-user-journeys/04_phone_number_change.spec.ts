import { test, expect } from '@playwright/test';
import { LoginPage } from '../../pages/LoginPage';
import { OnboardingPage } from '../../pages/OnboardingPage';
import { RoleSelectionPage } from '../../pages/RoleSelectionPage';
import { PrimaryMemberPage } from '../../pages/PrimaryMemberPage';
import { MobileChangePage } from '../../pages/MobileChangePage';
import { PhoneManager } from '../../utils/phone-manager';
import { testDataConfig } from '../../config/test-data.config';

test.describe('BJP Membership Portal – Phone Number Change Requests (2 Requests for Admin Approval & Rejection) @phonechange @regression', () => {

  test('E2E MOBILE NUMBER CHANGE: 3-Step Wizard -> Dual OTP Validations -> Submission -> Under Review State', async ({ page }) => {
    test.setTimeout(480000); // 8 minutes for two full progressive phone change requests

    const loginPage = new LoginPage(page);
    const onboardingPage = new OnboardingPage(page);
    const rolePage = new RoleSelectionPage(page);
    const pmPage = new PrimaryMemberPage(page);
    const mobileChangePage = new MobileChangePage(page);

    let user1CurrentPhone = '';
    let user1NewPhone = '';
    let user1MemberId = '';

    let user2CurrentPhone = '';
    let user2NewPhone = '';
    let user2MemberId = '';

    // =========================================================================
    // PHASE 1: USER 1 - PHONE CHANGE REQUEST #1 (TARGET: ADMIN APPROVAL)
    // =========================================================================
    console.log('\n=========================================================================');
    console.log('[PHASE 1] USER 1: Onboarding Fresh PM & Raising Phone Number Change Request #1');
    console.log('[PHASE 1] Purpose: To be Approved by Admin in Admin Management Suite');
    console.log('=========================================================================\n');

    user1CurrentPhone = await PhoneManager.getFreshPhoneNumber();
    console.log(`[PHASE 1] Selected fresh mobile for User 1 (Current): ${user1CurrentPhone}`);

    // Login & Dynamic OTP
    await loginPage.loginWithDynamicOtp(user1CurrentPhone);
    await page.waitForTimeout(2000);
    expect(page.url()).toContain('user-details');

    // Onboard as Primary Member
    await onboardingPage.completeOnboardingForm(testDataConfig.standardUser);
    await rolePage.selectRole('Primary Member');
    user1MemberId = await rolePage.confirmPrimaryMemberSuccess();
    console.log(`[PHASE 1] ✓ User 1 onboarded as Primary Member with ID: ${user1MemberId}`);
    expect(user1MemberId).toMatch(/^\d{10}$/);

    await pmPage.assertDashboardLoaded();
    expect(page.url()).toContain('/en/dashboard/myprofile');

    // Navigate to Mobile Number Change Wizard
    await mobileChangePage.navigateToMobileChange();

    // STEP 1: Verify Current Mobile Number
    console.log('\n[PHASE 1 - Step 1.1] Executing Step 1: Current Mobile Verification...');
    const wrongCurrent = user1CurrentPhone === '8813868727' ? '9876543210' : '8813868727';
    await mobileChangePage.verifyCurrentMobileMismatchError(wrongCurrent);

    const step1TriggerTime = await mobileChangePage.sendCurrentMobileOtp(user1CurrentPhone);
    await mobileChangePage.verifyCurrentMobileInvalidOtp('123457');
    await mobileChangePage.verifyCurrentMobileValidOtp(user1CurrentPhone, step1TriggerTime);

    // STEP 2: Verify New Mobile Number
    console.log('\n[PHASE 1 - Step 1.2] Executing Step 2: New Mobile Verification...');
    await mobileChangePage.verifySameAsCurrentMobileError(user1CurrentPhone);

    user1NewPhone = await PhoneManager.getFreshPhoneNumber();
    console.log(`[PHASE 1] Selected fresh destination mobile (New): ${user1NewPhone}`);

    const step2TriggerTime = await mobileChangePage.sendNewMobileOtp(user1NewPhone);
    await mobileChangePage.verifyNewMobileOtp(user1NewPhone, step2TriggerTime);

    // STEP 3: Enter More Details & Submit
    console.log('\n[PHASE 1 - Step 1.3] Executing Step 3: Enter details and Submit...');
    await mobileChangePage.submitChangeDetails(
      'harender.rawat@jarvis.consulting',
      'Other (Please specify)',
      'Lost old phone, requesting mobile number update to active line'
    );

    // Assert Final "Request Under Review" Screen
    await mobileChangePage.assertRequestUnderReview(user1CurrentPhone, user1NewPhone);

    console.log(`\n✓ PHASE 1 COMPLETE: User 1 Phone Change Request raised successfully!`);
    console.log(`   User 1 Member ID:     ${user1MemberId}`);
    console.log(`   Current Registered:   ${user1CurrentPhone}`);
    console.log(`   Target New Phone:     ${user1NewPhone}`);
    console.log(`   Status:               Pending Admin Approval\n`);

    // Clear session for User 2
    await page.context().clearCookies().catch(() => {});
    await page.goto(page.url().includes('bjp.org') ? page.url() : 'https://pmdrive-stage.bjp.org/');
    await page.evaluate(() => {
      try { localStorage.clear(); sessionStorage.clear(); } catch (e) {}
    }).catch(() => {});
    await page.waitForTimeout(2000);

    // =========================================================================
    // PHASE 2: USER 2 - PHONE CHANGE REQUEST #2 (TARGET: ADMIN REJECTION)
    // =========================================================================
    console.log('\n=========================================================================');
    console.log('[PHASE 2] USER 2: Onboarding Fresh PM & Raising Phone Number Change Request #2');
    console.log('[PHASE 2] Purpose: To be Rejected by Admin in Admin Management Suite');
    console.log('=========================================================================\n');

    user2CurrentPhone = await PhoneManager.getFreshPhoneNumber();
    console.log(`[PHASE 2] Selected fresh mobile for User 2 (Current): ${user2CurrentPhone}`);

    // Login & Dynamic OTP
    await loginPage.loginWithDynamicOtp(user2CurrentPhone);
    await page.waitForTimeout(2000);
    expect(page.url()).toContain('user-details');

    // Onboard as Primary Member
    await onboardingPage.completeOnboardingForm(testDataConfig.standardUser);
    await rolePage.selectRole('Primary Member');
    user2MemberId = await rolePage.confirmPrimaryMemberSuccess();
    console.log(`[PHASE 2] ✓ User 2 onboarded as Primary Member with ID: ${user2MemberId}`);
    expect(user2MemberId).toMatch(/^\d{10}$/);

    await pmPage.assertDashboardLoaded();
    expect(page.url()).toContain('/en/dashboard/myprofile');

    // Navigate to Mobile Number Change Wizard
    await mobileChangePage.navigateToMobileChange();

    // STEP 1: Verify Current Mobile Number
    console.log('\n[PHASE 2 - Step 2.1] Executing Step 1: Current Mobile Verification...');
    const wrongCurrent2 = user2CurrentPhone === '8813868727' ? '9876543210' : '8813868727';
    await mobileChangePage.verifyCurrentMobileMismatchError(wrongCurrent2);

    const step1TriggerTime2 = await mobileChangePage.sendCurrentMobileOtp(user2CurrentPhone);
    await mobileChangePage.verifyCurrentMobileValidOtp(user2CurrentPhone, step1TriggerTime2);

    // STEP 2: Verify New Mobile Number
    console.log('\n[PHASE 2 - Step 2.2] Executing Step 2: New Mobile Verification...');
    user2NewPhone = await PhoneManager.getFreshPhoneNumber();
    console.log(`[PHASE 2] Selected fresh destination mobile (New): ${user2NewPhone}`);

    const step2TriggerTime2 = await mobileChangePage.sendNewMobileOtp(user2NewPhone);
    await mobileChangePage.verifyNewMobileOtp(user2NewPhone, step2TriggerTime2);

    // STEP 3: Enter More Details & Submit
    console.log('\n[PHASE 2 - Step 2.3] Executing Step 3: Enter details and Submit...');
    await mobileChangePage.submitChangeDetails(
      'harender.rawat@jarvis.consulting',
      'Other (Please specify)',
      'Changing SIM card and moving to new telecom operator line'
    );

    // Assert Final "Request Under Review" Screen
    await mobileChangePage.assertRequestUnderReview(user2CurrentPhone, user2NewPhone);

    console.log(`\n✓ PHASE 2 COMPLETE: User 2 Phone Change Request raised successfully!`);
    console.log(`   User 2 Member ID:     ${user2MemberId}`);
    console.log(`   Current Registered:   ${user2CurrentPhone}`);
    console.log(`   Target New Phone:     ${user2NewPhone}`);
    console.log(`   Status:               Pending Admin Rejection\n`);

    // =========================================================================
    // FINAL SUMMARY FOR ADMIN AUTOMATION
    // =========================================================================
    console.log('\n=========================================================================');
    console.log('🎉 2 PHONE CHANGE REQUESTS SUCCESSFULLY RAISED FOR ADMIN PORTAL');
    console.log('=========================================================================');
    console.log(`Request 1 (To APPROVE): PM ID: ${user1MemberId} | Current: ${user1CurrentPhone} -> New: ${user1NewPhone}`);
    console.log(`Request 2 (To REJECT) : PM ID: ${user2MemberId} | Current: ${user2CurrentPhone} -> New: ${user2NewPhone}`);
    console.log('=========================================================================\n');

    await page.context().clearCookies().catch(() => {});
  });

});
