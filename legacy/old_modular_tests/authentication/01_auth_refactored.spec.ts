import { test, expect } from '../../fixtures/auth.fixture';
import { testDataConfig } from '../../config/test-data.config';
import { PhoneManager } from '../../utils/phone-manager';

test.describe('Stage 1 - Enterprise Authentication & Metabase OTP Refactoring @auth @smoke', () => {

  test('TC-AUTH-01: End-to-End Dynamic OTP Authentication & PM Landing @auth', async ({
    page,
    loginPage,
    onboardingPage,
    roleSelectionPage,
    primaryMemberPage,
  }) => {
    // Dynamically check Metabase DB 44 (pm-drive-staging) to ensure number does NOT exist
    // in pm_users or primary_members before initiating login and onboarding
    const testPhone = await PhoneManager.getFreshPhoneNumber();
    console.log(`\n======================================================`);
    console.log(`[STAGE 1 TEST] Executing Authentication for Phone: ${testPhone}`);
    console.log(`======================================================\n`);

    // 1. Navigate to target portal
    await loginPage.navigateTo();
    expect(page.url()).toContain('pmdrive-stage.bjp.org');
    await loginPage.captureScreenshot('01_login_page_loaded');

    // 2. Submit Phone and check terms
    const triggerTimestamp = await loginPage.submitPhoneForOtp(testPhone);
    expect(triggerTimestamp).toBeGreaterThan(0);
    await loginPage.captureScreenshot('02_phone_submitted');

    // 3. Retrieve dynamic OTP from Metabase
    const { otpHelper } = await import('../../utils/otp-helper');
    const otp = await otpHelper.getLatestOtp(testPhone, triggerTimestamp);
    expect(otp).toMatch(/^\d{4,6}$/);
    console.log(`[STAGE 1 TEST] Successfully fetched fresh OTP: ${otp}`);

    // 4. Fill OTP and verify
    await loginPage.fillOtp(otp);
    await loginPage.captureScreenshot('03_otp_filled');
    await loginPage.verifyOtp();

    // 5. Handle post-OTP routing
    const currentUrl = page.url();
    console.log(`[STAGE 1 TEST] Landed on URL after OTP: ${currentUrl}`);

    if (currentUrl.includes('user-details')) {
      console.log('[STAGE 1 TEST] New user detected (aasm_state: incomplete). Completing profile...');
      await onboardingPage.completeOnboardingForm(testDataConfig.standardUser);
      await roleSelectionPage.selectRole('Primary Member');
      const pmId = await roleSelectionPage.confirmPrimaryMemberSuccess();
      if (pmId) {
        expect(pmId).toMatch(/^\d{10}$/);
      }
    }

    // If congratulations popup is present on screen, confirm it
    if (await roleSelectionPage.okayButton.isVisible().catch(() => false)) {
      await roleSelectionPage.confirmPrimaryMemberSuccess();
    }

    // 6. Assert Primary Member Dashboard is reached
    await primaryMemberPage.assertDashboardLoaded();
    const metrics = await primaryMemberPage.extractDashboardMetrics();
    console.log('[STAGE 1 TEST] Verified PM Dashboard Metrics:');
    console.log(`- Member Name: ${metrics.memberName}`);
    console.log(`- Member ID: ${metrics.membershipId}`);
    console.log(`- State: ${metrics.state}`);
    console.log(`- Expiry Date: ${metrics.expiryDateText}`);
    console.log(`- Expiry Countdown: ${metrics.expiryDaysRemaining} days`);

    expect(metrics.memberName).toBeTruthy();
    expect(metrics.membershipId).toMatch(/^\d{10}$/);
    expect(metrics.expiryDateText).toBe('02nd September 2030');
    expect(metrics.expiryDaysRemaining).toBeGreaterThan(1000);

    await primaryMemberPage.captureScreenshot('04_stage1_dashboard_verified');
    console.log('\n======================================================');
    console.log('✓ STAGE 1 ACCEPTANCE CRITERIA PASSED: Clean & Reusable!');
    console.log('======================================================\n');
  });

});
