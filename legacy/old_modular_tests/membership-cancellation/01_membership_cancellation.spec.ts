import { test, expect } from '../../fixtures/auth.fixture';
import { PrimaryMemberPage } from '../../pages/PrimaryMemberPage';
import { OTPHelper } from '../../utils/otp-helper';

test.describe('Stage 6 - Membership Cancellation Suite @cancellation @regression', () => {

  test('TC-CANCEL-01: Verify Cancel Membership modal validation and initial controls', async ({ authenticatedPmPage }) => {
    const pmPage = new PrimaryMemberPage(authenticatedPmPage);

    // Open modal
    const modal = await pmPage.openCancelMembershipModal();
    await modal.assertModalLoaded();

    // Verify fields are initially empty
    await expect(modal.reasonTextarea).toHaveValue('');
    await expect(modal.mobileInput).toHaveValue('');

    // Close modal
    await modal.closeModal();
    const isVisible = await modal.isModalVisible();
    expect(isVisible).toBeFalsy();
    console.log('[TC-CANCEL-01] ✓ Modal controls and dismiss verified.');
  });

  test('TC-CANCEL-02: Verify Send OTP generates fresh Metabase OTP and displays 6-digit boxes', async ({ authenticatedPmPage }) => {
    const pmPage = new PrimaryMemberPage(authenticatedPmPage);
    const phone = (authenticatedPmPage as any).authenticatedPhone;
    expect(phone, 'Dynamic authenticated phone must be present').toBeTruthy();

    const modal = await pmPage.openCancelMembershipModal();
    await modal.enterReason('Quality assurance cancellation testing');
    await modal.enterMobileNumber(phone);

    // Click Send OTP
    const triggerTime = await modal.clickSendOtp();
    await expect(modal.verifyOtpButton).toBeVisible({ timeout: 10000 });
    expect(await modal.otpBoxes.count()).toBe(6);

    // Verify Metabase received the cancellation OTP
    const otp = await OTPHelper.getFreshOtp(phone, triggerTime, 10);
    console.log(`[TC-CANCEL-02] ✓ Fresh cancellation OTP verified in Metabase: [${otp}]`);
    expect(otp).toMatch(/^\d{6}$/);

    // Dismiss modal cleanly
    await modal.closeModal();
  });

  test('TC-CANCEL-03: Verify Resend OTP countdown timer inside the modal', async ({ authenticatedPmPage }) => {
    const pmPage = new PrimaryMemberPage(authenticatedPmPage);
    const phone = (authenticatedPmPage as any).authenticatedPhone;
    expect(phone, 'Dynamic authenticated phone must be present').toBeTruthy();

    const modal = await pmPage.openCancelMembershipModal();
    await modal.enterReason('Testing resend timer');
    await modal.enterMobileNumber(phone);

    await modal.clickSendOtp();
    await expect(modal.resendTimerText).toBeVisible({ timeout: 10000 });
    const timerText = await modal.resendTimerText.innerText();
    console.log(`[TC-CANCEL-03] Timer text: ${timerText}`);
    expect(timerText).toMatch(/Resend in \d+s/i);

    await modal.closeModal();
  });
});
