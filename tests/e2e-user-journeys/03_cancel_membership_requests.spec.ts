import { test, expect } from '@playwright/test';
import { LoginPage } from '../../pages/LoginPage';
import { OnboardingPage } from '../../pages/OnboardingPage';
import { RoleSelectionPage } from '../../pages/RoleSelectionPage';
import { PrimaryMemberPage } from '../../pages/PrimaryMemberPage';
import { PhoneManager } from '../../utils/phone-manager';
import { OTPHelper } from '../../utils/otp-helper';
import { testDataConfig } from '../../config/test-data.config';
import { envConfig } from '../../config/environment.config';

test.describe('BJP Membership Portal – Cancel Membership Requests (2 Primary Members for Admin Approval & Rejection) @cancellation @regression', () => {

  test('E2E CANCEL MEMBERSHIP LIFECYCLE: 2 PM Users -> Negative Phone & OTP Validations -> Resend OTP -> Confirmation Popup -> Success Dialog -> Duplicate Re-Attempt Audit', async ({ page }) => {
    test.setTimeout(480000); // 8 minutes for two full sequential PM cancellation lifecycles

    const loginPage = new LoginPage(page);
    const onboardingPage = new OnboardingPage(page);
    const rolePage = new RoleSelectionPage(page);
    const pmPage = new PrimaryMemberPage(page);

    let user1Phone = '';
    let user1MemberId = '';
    let user2Phone = '';
    let user2MemberId = '';

    // =========================================================================
    // PHASE 1: USER 1 - PRIMARY MEMBER CANCEL REQUEST (TARGET: ADMIN APPROVAL)
    // =========================================================================
    console.log('\n=========================================================================');
    console.log('[PHASE 1] USER 1: Onboarding Fresh PM & Raising Cancellation Request #1');
    console.log('[PHASE 1] Purpose: To be Approved by Admin in Admin Management Suite');
    console.log('=========================================================================\n');

    user1Phone = await PhoneManager.getFreshPhoneNumber();
    console.log(`[PHASE 1] Selected fresh mobile number for User 1: ${user1Phone}`);

    // Login & Dynamic OTP
    await loginPage.loginWithDynamicOtp(user1Phone);
    await page.waitForTimeout(2000);
    expect(page.url()).toContain('user-details');

    // Onboard as Primary Member
    await onboardingPage.completeOnboardingForm(testDataConfig.standardUser);
    await rolePage.selectRole('Primary Member');
    user1MemberId = await rolePage.confirmPrimaryMemberSuccess();
    console.log(`[PHASE 1] ✓ User 1 onboarded as Primary Member with ID: ${user1MemberId}`);
    expect(user1MemberId).toMatch(/^\d{10}$/);

    // Assert Dashboard Loaded
    await pmPage.assertDashboardLoaded();
    expect(page.url()).toContain('/en/dashboard/myprofile');

    // Open Cancel Membership Modal
    console.log('\n[PHASE 1 - Step 1.1] Opening Cancel Membership modal...');
    const modal1 = await pmPage.openCancelMembershipModal();
    await modal1.assertModalLoaded();

    // Enter Cancellation Reason
    const reason1 = 'I have to prepare for defence so i am cancelling my party membership. Thank you';
    await modal1.enterReason(reason1);

    // Negative Phone Test: Phone Mismatch Error
    console.log('\n[PHASE 1 - Step 1.2] Executing negative phone validation (mismatched phone)...');
    const wrongPhone = user1Phone === '8813868727' ? '9876543210' : '8813868727';
    await modal1.verifyPhoneMismatchError(wrongPhone);

    // Positive Phone Entry: Correct Registered Phone
    console.log('\n[PHASE 1 - Step 1.3] Entering correct registered mobile number...');
    await modal1.enterMobileNumber(user1Phone);
    await page.waitForTimeout(500);
    expect(await modal1.isSendOtpEnabled()).toBeTruthy();

    // Trigger Send OTP
    console.log('\n[PHASE 1 - Step 1.4] Sending OTP for membership cancellation...');
    let triggerTime1 = await modal1.clickSendOtp();

    // Verify Reason Field is Disabled on OTP screen
    console.log('\n[PHASE 1 - Step 1.5] Verifying Reason textarea is disabled on OTP screen...');
    await modal1.verifyReasonDisabledOnOtp();

    // Negative OTP Test: Invalid OTP Error Toast
    console.log('\n[PHASE 1 - Step 1.6] Executing negative OTP validation (wrong OTP: "123459")...');
    await modal1.verifyInvalidOtpError('123459');

    // Resend OTP / Verify OTP screen
    console.log('\n[PHASE 1 - Step 1.7] Testing Resend OTP / fetching fresh valid OTP from Metabase...');
    const resendTime1 = await modal1.clickResendOtp();
    const otpTrigger1 = resendTime1 > 0 ? resendTime1 : triggerTime1;

    // Fetch Valid OTP from Metabase & Verify
    const validOtp1 = await OTPHelper.getFreshOtp(user1Phone, otpTrigger1, 15);
    console.log(`[PHASE 1] Retrieved valid Metabase cancellation OTP for ${user1Phone}: [${validOtp1}]`);
    expect(validOtp1).toMatch(/^\d{6}$/);

    await modal1.clearOtp();
    await modal1.enterOtp(validOtp1);
    await modal1.clickVerifyOtp();

    // Confirmation Popup (Image 3)
    console.log('\n[PHASE 1 - Step 1.8] Handling Confirmation warning popup...');
    await modal1.confirmCancellation();

    // Success Dialog (Image 4)
    console.log('\n[PHASE 1 - Step 1.9] Verifying Success popup dialog...');
    await modal1.assertSuccessDialog();

    // Re-Attempt Check (Image 5)
    console.log('\n[PHASE 1 - Step 1.10] Verifying duplicate cancellation attempt warning...');
    await modal1.verifyAlreadyRequestedState();

    console.log(`\n✓ PHASE 1 COMPLETE: User 1 Cancellation Request submitted successfully!`);
    console.log(`   User 1 Phone:     ${user1Phone}`);
    console.log(`   User 1 Member ID: ${user1MemberId}`);
    console.log(`   Status:           Pending Admin Approval\n`);

    // Clear session for User 2
    await page.goto('about:blank');
    await page.evaluate(() => {
      try { localStorage.clear(); sessionStorage.clear(); } catch (e) {}
    }).catch(() => {});
    await page.context().clearCookies().catch(() => {});
    await page.waitForTimeout(2000);

    // =========================================================================
    // PHASE 2: USER 2 - PRIMARY MEMBER CANCEL REQUEST (TARGET: ADMIN REJECTION)
    // =========================================================================
    console.log('\n=========================================================================');
    console.log('[PHASE 2] USER 2: Onboarding Fresh PM & Raising Cancellation Request #2');
    console.log('[PHASE 2] Purpose: To be Rejected by Admin in Admin Management Suite');
    console.log('=========================================================================\n');

    user2Phone = await PhoneManager.getFreshPhoneNumber();
    console.log(`[PHASE 2] Selected fresh mobile number for User 2: ${user2Phone}`);

    // Login & Dynamic OTP
    await loginPage.loginWithDynamicOtp(user2Phone);
    await page.waitForTimeout(2000);
    expect(page.url()).toContain('user-details');

    // Onboard as Primary Member
    await onboardingPage.completeOnboardingForm(testDataConfig.standardUser);
    await rolePage.selectRole('Primary Member');
    user2MemberId = await rolePage.confirmPrimaryMemberSuccess();
    console.log(`[PHASE 2] ✓ User 2 onboarded as Primary Member with ID: ${user2MemberId}`);
    expect(user2MemberId).toMatch(/^\d{10}$/);

    // Assert Dashboard Loaded
    await pmPage.assertDashboardLoaded();
    expect(page.url()).toContain('/en/dashboard/myprofile');

    // Open Cancel Membership Modal
    console.log('\n[PHASE 2 - Step 2.1] Opening Cancel Membership modal...');
    const modal2 = await pmPage.openCancelMembershipModal();
    await modal2.assertModalLoaded();

    // Enter Cancellation Reason
    const reason2 = 'Relocating overseas for higher education, requesting membership cancellation. Thank you.';
    await modal2.enterReason(reason2);

    // Negative Phone Test: Phone Mismatch Error
    console.log('\n[PHASE 2 - Step 2.2] Executing negative phone validation (mismatched phone)...');
    const wrongPhone2 = user2Phone === '8813868727' ? '9876543210' : '8813868727';
    await modal2.verifyPhoneMismatchError(wrongPhone2);

    // Positive Phone Entry: Correct Registered Phone
    console.log('\n[PHASE 2 - Step 2.3] Entering correct registered mobile number...');
    await modal2.enterMobileNumber(user2Phone);
    await page.waitForTimeout(500);
    expect(await modal2.isSendOtpEnabled()).toBeTruthy();

    // Trigger Send OTP
    console.log('\n[PHASE 2 - Step 2.4] Sending OTP for membership cancellation...');
    let triggerTime2 = await modal2.clickSendOtp();

    // Verify Reason Field is Disabled on OTP screen
    console.log('\n[PHASE 2 - Step 2.5] Verifying Reason textarea is disabled on OTP screen...');
    await modal2.verifyReasonDisabledOnOtp();

    // Negative OTP Test: Invalid OTP Error Toast
    console.log('\n[PHASE 2 - Step 2.6] Executing negative OTP validation (wrong OTP: "123459")...');
    await modal2.verifyInvalidOtpError('123459');

    // Resend OTP / Verify OTP screen
    console.log('\n[PHASE 2 - Step 2.7] Testing Resend OTP / fetching fresh valid OTP from Metabase...');
    const resendTime2 = await modal2.clickResendOtp();
    const otpTrigger2 = resendTime2 > 0 ? resendTime2 : triggerTime2;

    // Fetch Valid OTP from Metabase & Verify
    const validOtp2 = await OTPHelper.getFreshOtp(user2Phone, otpTrigger2, 15);
    console.log(`[PHASE 2] Retrieved valid Metabase cancellation OTP for ${user2Phone}: [${validOtp2}]`);
    expect(validOtp2).toMatch(/^\d{6}$/);

    await modal2.clearOtp();
    await modal2.enterOtp(validOtp2);
    await modal2.clickVerifyOtp();

    // Confirmation Popup (Image 3)
    console.log('\n[PHASE 2 - Step 2.8] Handling Confirmation warning popup...');
    await modal2.confirmCancellation();

    // Success Dialog (Image 4)
    console.log('\n[PHASE 2 - Step 2.9] Verifying Success popup dialog...');
    await modal2.assertSuccessDialog();

    // Re-Attempt Check (Image 5)
    console.log('\n[PHASE 2 - Step 2.10] Verifying duplicate cancellation attempt warning...');
    await modal2.verifyAlreadyRequestedState();

    console.log(`\n✓ PHASE 2 COMPLETE: User 2 Cancellation Request submitted successfully!`);
    console.log(`   User 2 Phone:     ${user2Phone}`);
    console.log(`   User 2 Member ID: ${user2MemberId}`);
    console.log(`   Status:           Pending Admin Rejection\n`);

    // =========================================================================
    // FINAL SUMMARY FOR ADMIN AUTOMATION
    // =========================================================================
    console.log('\n=========================================================================');
    console.log('🎉 2 CANCELLATION REQUESTS SUCCESSFULLY RAISED FOR ADMIN PORTAL');
    console.log('=========================================================================');
    console.log(`Request 1 (To APPROVE): Phone: ${user1Phone} | Member ID: ${user1MemberId}`);
    console.log(`Request 2 (To REJECT) : Phone: ${user2Phone} | Member ID: ${user2MemberId}`);
    console.log('=========================================================================\n');

    await page.context().clearCookies().catch(() => {});
  });

});
