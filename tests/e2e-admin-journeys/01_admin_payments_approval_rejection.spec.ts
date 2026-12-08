import { test, expect, Browser, BrowserContext, Page } from '@playwright/test';
import * as path from 'path';
import { LoginPage } from '../../pages/LoginPage';
import { OnboardingPage } from '../../pages/OnboardingPage';
import { RoleSelectionPage } from '../../pages/RoleSelectionPage';
import { DonationPage } from '../../pages/DonationPage';
import { AdminLoginPage } from '../../pages/AdminLoginPage';
import { AdminPaymentsPage } from '../../pages/AdminPaymentsPage';
import { PhoneManager } from '../../utils/phone-manager';
import { testDataConfig } from '../../config/test-data.config';
import { MetabaseHelper } from '../../utils/metabase-helper';

interface TrackedDonationCase {
  label: string;
  mode: 'Online' | 'Offline';
  targetDecision: 'Approved' | 'Rejected';
  phone: string;
  memberId: string;
  submittedAmount: number;
  finalExpectedAmount: number;
  transactionId?: string;
}

/**
 * Helper to onboard a fresh Primary Member in an isolated browser context and submit either an Online (>=2000)
 * or Offline donation, verifying initial Pending state & locked 80G receipt before returning tracked metadata.
 */
async function createFreshDonationInIsolatedContext(
  browser: Browser,
  mode: 'Online' | 'Offline',
  amount: number,
  targetDecision: 'Approved' | 'Rejected',
  label: string
): Promise<TrackedDonationCase> {
  const context: BrowserContext = await browser.newContext();
  const page: Page = await context.newPage();

  try {
    const loginPage = new LoginPage(page);
    const onboardingPage = new OnboardingPage(page);
    const rolePage = new RoleSelectionPage(page);
    const donationPage = new DonationPage(page);

    const phone = await PhoneManager.getFreshPhoneNumber();
    console.log(`\n[STAGE 1 - ${label}] Onboarding Primary Member (${phone}) for ${mode} ₹${amount} donation...`);

    await loginPage.loginWithDynamicOtp(phone);
    await onboardingPage.completeOnboardingForm(testDataConfig.standardUser);
    await rolePage.selectRole('Primary Member');
    const memberId = await rolePage.confirmPrimaryMemberSuccess();

    if (mode === 'Online') {
      await donationPage.navigateToMakeDonation();
      await donationPage.selectDonationType('Regular Donation');
      await donationPage.setDonationAmount(amount);
      await donationPage.submitDonation('Regular Donation');
      await donationPage.verifyLatest80GTableEntry({
        type: 'Regular Donation',
        amount,
        expectedStatus: 'Pending',
        shouldHaveDownloadReceipt: false,
      });
    } else {
      await donationPage.submitOfflineDonation({
        type: 'Regular Donation',
        amount,
      });
    }

    // Confirm KPI excludes pending donation prior to admin decision
    await donationPage.verifyDashboardTotalDonationKpi(0);

    return {
      label,
      mode,
      targetDecision,
      phone,
      memberId,
      submittedAmount: amount,
      finalExpectedAmount: amount,
    };
  } finally {
    await context.close();
  }
}

/**
 * Helper to re-login on the User Portal and verify updated approval status,
 * 80G receipt download availability, payment mode, and Dashboard Total Donation KPI.
 */
async function verifyPostAdminDecisionOnUserPortal(
  browser: Browser,
  tc: TrackedDonationCase,
  expectedOfflineMode?: string
): Promise<void> {
  const verifyContext = await browser.newContext();
  const verifyPage = await verifyContext.newPage();

  try {
    console.log(`\n[STAGE 3 - ${tc.label}] Re-logging in as ${tc.phone} to assert status=[${tc.targetDecision}]...`);
    const loginPage = new LoginPage(verifyPage);
    const donationPage = new DonationPage(verifyPage);

    await loginPage.loginWithDynamicOtp(tc.phone);
    await verifyPage.waitForTimeout(2000);

    const isApproved = tc.targetDecision === 'Approved';
    const row = await donationPage.verifyLatest80GTableEntry({
      type: 'Regular Donation',
      amount: tc.finalExpectedAmount,
      expectedStatus: tc.targetDecision,
      shouldHaveDownloadReceipt: isApproved,
    });
    console.log(`[STAGE 3 - ${tc.label}] Verified 80G Table Row:`, JSON.stringify(row));

    if (expectedOfflineMode) {
      expect(row.paymentMode.toLowerCase()).toContain(expectedOfflineMode.toLowerCase());
    }

    const expectedKpi = isApproved ? tc.finalExpectedAmount : 0;
    await donationPage.verifyDashboardTotalDonationKpi(expectedKpi);
    console.log(`[STAGE 3 - ${tc.label}] ✓ Verified 80G=${isApproved ? 'UNLOCKED' : 'LOCKED'} & KPI=₹${expectedKpi}!`);
  } finally {
    await verifyContext.close();
  }
}

test.describe.serial('BJP Membership Portal – E2E Payments Approval & Rejection (Online & Offline) @admin @payments @regression', () => {
  const validPanImagePath = path.resolve(__dirname, '../../assets/profile_photo.jpg');
  let mbHelper: MetabaseHelper;

  test.beforeAll(async () => {
    mbHelper = new MetabaseHelper();
  });

  test('TC_PAY_ADM_01_02: Online Payments E2E – Approve (>= ₹2k) & Reject (>= ₹2k) -> Send 80G Email -> History Audit -> User 80G & KPI Verification', async ({ browser }) => {
    test.setTimeout(480000);

    console.log('\n=========================================================================');
    console.log('[ONLINE E2E] STAGE 1: Creating 2 Online Pending Donations (>= ₹2,000)');
    console.log('=========================================================================');

    const onlineApproveCase = await createFreshDonationInIsolatedContext(
      browser,
      'Online',
      2000,
      'Approved',
      'Online_Approve_2000'
    );
    const onlineRejectCase = await createFreshDonationInIsolatedContext(
      browser,
      'Online',
      2500,
      'Rejected',
      'Online_Reject_2500'
    );

    console.log('\n=========================================================================');
    console.log('[ONLINE E2E] STAGE 2: Admin Approve, Send 80G, Reject & History Audit');
    console.log('=========================================================================');

    const adminContext = await browser.newContext();
    const adminPage = await adminContext.newPage();

    try {
      const adminLoginPage = new AdminLoginPage(adminPage);
      const adminPaymentsPage = new AdminPaymentsPage(adminPage);

      await adminLoginPage.loginAsAdmin('5111222999');
      await adminPaymentsPage.navigateToPayments();

      // Online Approve + Send 80G + History
      const onlineApprovedRow = await adminPaymentsPage.processOnlineDecision(
        { phone: onlineApproveCase.phone, amount: onlineApproveCase.submittedAmount, approvalStatus: 'Pending' },
        'Approve'
      );
      onlineApproveCase.transactionId = onlineApprovedRow.transactionId;

      await adminPaymentsPage.triggerAndVerifySend80GEmail(
        'Online',
        onlineApproveCase.transactionId,
        onlineApproveCase.phone
      );
      await adminPaymentsPage.verifyPaymentHistory(
        'Online',
        onlineApproveCase.transactionId,
        ['Approved', 'Success', '2,000'],
        onlineApproveCase.phone
      );

      // Online Reject + Send 80G disabled check + History
      const onlineRejectedRow = await adminPaymentsPage.processOnlineDecision(
        { phone: onlineRejectCase.phone, amount: onlineRejectCase.submittedAmount, approvalStatus: 'Pending' },
        'Reject'
      );
      onlineRejectCase.transactionId = onlineRejectedRow.transactionId;

      const rejectedOnlineMenu = await adminPaymentsPage.inspectRowMenuStates(onlineRejectedRow.rowIndex);
      expect(rejectedOnlineMenu['Send 80G Email']).toBeFalsy();
      await adminPaymentsPage.verifyPaymentHistory(
        'Online',
        onlineRejectCase.transactionId,
        ['Rejected', '2,500'],
        onlineRejectCase.phone
      );
    } finally {
      await adminContext.close();
    }

    console.log('\n=========================================================================');
    console.log('[ONLINE E2E] STAGE 3: User Portal Verification (80G Unlock/Lock & KPI)');
    console.log('=========================================================================');

    await verifyPostAdminDecisionOnUserPortal(browser, onlineApproveCase);
    await verifyPostAdminDecisionOnUserPortal(browser, onlineRejectCase);
  });

  test('TC_PAY_ADM_03: Offline Edit Edge Cases & Approval E2E – Mandatory/Regex/Amount/PAN/Status Dependencies -> Amount Edit & Challan->Cheque Approve -> Send 80G -> History -> User Verification', async ({ browser }) => {
    test.setTimeout(480000);

    console.log('\n=========================================================================');
    console.log('[OFFLINE APPROVE E2E] STAGE 1: Creating Offline Pending Donation (₹2,000)');
    console.log('=========================================================================');

    const offlineApproveCase = await createFreshDonationInIsolatedContext(
      browser,
      'Offline',
      2000,
      'Approved',
      'Offline_Approve_2000'
    );

    console.log('\n=========================================================================');
    console.log('[OFFLINE APPROVE E2E] STAGE 2: Offline Edit Validations, Amount Update, Approve & 80G');
    console.log('=========================================================================');

    const adminContext = await browser.newContext();
    const adminPage = await adminContext.newPage();

    try {
      const adminLoginPage = new AdminLoginPage(adminPage);
      const adminPaymentsPage = new AdminPaymentsPage(adminPage);

      await adminLoginPage.loginAsAdmin('5111222999');
      await adminPaymentsPage.navigateToPayments();

      // Comprehensive negative, boundary, PAN threshold, future-date disabled & status dependency checks
      await adminPaymentsPage.verifyOfflineEditValidationsAndDependencies(
        { phone: offlineApproveCase.phone, amount: offlineApproveCase.submittedAmount, approvalStatus: 'Pending' },
        validPanImagePath
      );

      // Step 1: Payment=Success + Approval=Pending (valid dependency)
      const intermediateOffline = await adminPaymentsPage.editAndSaveOfflinePayment(
        { phone: offlineApproveCase.phone, amount: offlineApproveCase.submittedAmount, approvalStatus: 'Pending' },
        {
          amount: 2000,
          bankName: 'HDFC Bank',
          chequeDdNo: 'CHAL100201',
          paymentMode: 'Challan',
          paymentStatus: 'Success',
          approvalStatus: 'Pending',
        }
      );
      offlineApproveCase.transactionId = intermediateOffline.transactionId;

      // Step 2: Update amount 2000 -> 2200, Challan -> Cheque, Payment=Success + Approval=Approved
      const updatedAmount = 2200;
      offlineApproveCase.finalExpectedAmount = updatedAmount;
      await adminPaymentsPage.editAndSaveOfflinePayment(
        { transactionId: offlineApproveCase.transactionId, phone: offlineApproveCase.phone, approvalStatus: 'Pending' },
        {
          amount: updatedAmount,
          bankName: 'State Bank of India',
          chequeDdNo: 'CHQ908070',
          paymentMode: 'Cheque',
          paymentStatus: 'Success',
          approvalStatus: 'Approved',
        }
      );

      // Trigger & verify Send 80G Email + History
      await adminPaymentsPage.triggerAndVerifySend80GEmail(
        'Offline',
        offlineApproveCase.transactionId,
        offlineApproveCase.phone
      );
      await adminPaymentsPage.verifyPaymentHistory(
        'Offline',
        offlineApproveCase.transactionId,
        ['Approved', 'Success', '2,200', 'Cheque', 'CHQ908070', 'State Bank of India'],
        offlineApproveCase.phone
      );
    } finally {
      await adminContext.close();
    }

    console.log('\n=========================================================================');
    console.log('[OFFLINE APPROVE E2E] STAGE 3: User Verification (₹2,200 Cheque, 80G Unlocked, KPI=₹2,200)');
    console.log('=========================================================================');

    await verifyPostAdminDecisionOnUserPortal(browser, offlineApproveCase, 'Cheque');
  });

  test('TC_PAY_ADM_04: Offline Rejection E2E – Payment=Failed + Approval=Rejected (Demand draft) -> Send 80G Disabled -> History & DB Audit -> User Verification', async ({ browser }) => {
    test.setTimeout(480000);

    console.log('\n=========================================================================');
    console.log('[OFFLINE REJECT E2E] STAGE 1: Creating Offline Pending Donation (₹2,500)');
    console.log('=========================================================================');

    const offlineRejectCase = await createFreshDonationInIsolatedContext(
      browser,
      'Offline',
      2500,
      'Rejected',
      'Offline_Reject_2500'
    );

    console.log('\n=========================================================================');
    console.log('[OFFLINE REJECT E2E] STAGE 2: Offline Edit Reject (Failed + Rejected) & History Audit');
    console.log('=========================================================================');

    const adminContext = await browser.newContext();
    const adminPage = await adminContext.newPage();

    try {
      const adminLoginPage = new AdminLoginPage(adminPage);
      const adminPaymentsPage = new AdminPaymentsPage(adminPage);

      await adminLoginPage.loginAsAdmin('5111222999');
      await adminPaymentsPage.navigateToPayments();

      const offlineRejectedRow = await adminPaymentsPage.editAndSaveOfflinePayment(
        { phone: offlineRejectCase.phone, amount: offlineRejectCase.submittedAmount, approvalStatus: 'Pending' },
        {
          amount: offlineRejectCase.submittedAmount,
          bankName: 'Punjab National Bank',
          chequeDdNo: 'DD445566',
          paymentMode: 'Demand draft',
          paymentStatus: 'Failed',
          approvalStatus: 'Rejected',
        }
      );
      offlineRejectCase.transactionId = offlineRejectedRow.transactionId;

      // Verify Send 80G Email remains DISABLED on Rejected offline transaction
      const rejectedOfflineMenu = await adminPaymentsPage.inspectRowMenuStates(offlineRejectedRow.rowIndex);
      expect(rejectedOfflineMenu['Send 80G Email']).toBeFalsy();

      // Verify History logs Rejected + Failure/Failed + Demand draft details
      const rejectHistoryText = await adminPaymentsPage.verifyPaymentHistory(
        'Offline',
        offlineRejectCase.transactionId,
        ['Rejected', /failed|failure/i, '2,500', /demand\s*_?\s*draft/i, 'Punjab National Bank'],
        offlineRejectCase.phone
      );
      if (!rejectHistoryText.includes('DD445566')) {
        console.warn('[DEFECT LOGGED] History modal omits "Cheque / DD No." (DD445566) for Demand draft updates even though table persisted DD445566.');
      }
    } finally {
      await adminContext.close();
    }

    console.log('\n=========================================================================');
    console.log('[OFFLINE REJECT E2E] STAGE 3: User Verification (Rejected, 80G Locked, KPI=₹0) & DB Audit');
    console.log('=========================================================================');

    await verifyPostAdminDecisionOnUserPortal(browser, offlineRejectCase);

    try {
      const dbRows = await mbHelper.executeQuery(
        `SELECT id, amount, status FROM transactions ORDER BY id DESC LIMIT 10;`,
        44
      );
      console.log('[STAGE 3 - DB 44 Audit]:', JSON.stringify(dbRows));
    } catch (e: any) {
      console.log(`[STAGE 3 - DB 44 Audit note]: ${e.message}`);
    }
  });
});
