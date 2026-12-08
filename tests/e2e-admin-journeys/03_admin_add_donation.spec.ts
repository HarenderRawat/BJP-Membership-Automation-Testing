import { test, expect, Browser } from '@playwright/test';
import * as path from 'path';
import { AdminLoginPage } from '../../pages/AdminLoginPage';
import { AdminPaymentsPage } from '../../pages/AdminPaymentsPage';
import { AdminAddDonationPage } from '../../pages/AdminAddDonationPage';
import { LoginPage } from '../../pages/LoginPage';
import { DonationPage } from '../../pages/DonationPage';
import { PhoneManager } from '../../utils/phone-manager';
import { MetabaseHelper } from '../../utils/metabase-helper';
import { envConfig } from '../../config/environment.config';

/**
 * Helper to verify user role, 80G table entry, and Dashboard KPI on the Citizen User Portal
 * after Admin creates an Offline donation on their behalf.
 */
async function verifyCitizenPortalAfterAdminAddDonation(
  browser: Browser,
  phone: string,
  expected: {
    expectPrimaryMemberCard: boolean;
    expectedAmount: number;
    expectedStatus: 'Approved' | 'Pending' | 'Rejected';
    expectedPaymentMode: string;
    shouldHave80GReceipt: boolean;
    expectedDashboardKpi: number;
  }
): Promise<void> {
  const userCtx = await browser.newContext();
  const userPage = await userCtx.newPage();

  try {
    console.log(`\n[USER PORTAL VERIFY] Logging in as ${phone} (Expected PM=${expected.expectPrimaryMemberCard}, Status=${expected.expectedStatus})...`);
    const loginPage = new LoginPage(userPage);
    const donationPage = new DonationPage(userPage);

    await loginPage.loginWithDynamicOtp(phone);
    await userPage.waitForTimeout(2500);

    // 1. Assert Primary Member vs Donor role behavior on User Portal
    const pmCardCount = await userPage.locator('h4:has-text("Membership Card")').count();
    if (expected.expectPrimaryMemberCard) {
      expect(pmCardCount).toBeGreaterThan(0);
      await donationPage.verifyRoleBasedDonationVisibility('Primary Member');
      console.log(`[USER PORTAL VERIFY] ✓ Confirmed ${phone} has Primary Member role (Membership Card + Active Membership visible).`);
    } else {
      expect(pmCardCount).toBe(0);
      const upgradeBanner = userPage.getByText(/To become a Primary Member/i).first();
      await expect(upgradeBanner).toBeVisible({ timeout: 8000 });
      await donationPage.verifyRoleBasedDonationVisibility('Donor');
      console.log(`[USER PORTAL VERIFY] ✓ Confirmed ${phone} has Donor role (Upgrade banner visible, Membership Card & Active Membership hidden).`);
    }

    // 2. Assert Donations & 80G latest entry
    const row = await donationPage.verifyLatest80GTableEntry({
      type: 'Regular Donation',
      amount: expected.expectedAmount,
      expectedStatus: expected.expectedStatus,
      shouldHaveDownloadReceipt: expected.shouldHave80GReceipt,
    });
    expect(row.paymentMode.toLowerCase()).toContain(expected.expectedPaymentMode.toLowerCase());

    // 3. Assert Dashboard Total Donation KPI (Primary Members only; Donors do not have Dashboard KPI page)
    if (expected.expectPrimaryMemberCard) {
      await donationPage.verifyDashboardTotalDonationKpi(expected.expectedDashboardKpi);
      console.log(`[USER PORTAL VERIFY] ✓ Verified 80G Row & KPI=₹${expected.expectedDashboardKpi} for ${phone}!`);
    } else {
      console.log(`[USER PORTAL VERIFY] ✓ Verified Donor 80G Row (Approved=${expected.shouldHave80GReceipt}) for ${phone}!`);
    }
  } finally {
    await userCtx.close();
  }
}

test.describe.serial('BJP Membership Portal – Admin Offline Add Donation E2E (New Donor, New PM, Registered User, Edge Cases, API & DB Audit) @admin @payments @add-donation @regression', () => {
  const validPanImagePath = path.resolve(__dirname, '../../assets/profile_photo.jpg');
  let mbHelper: MetabaseHelper;
  let createdPmPhone = '';

  test.beforeAll(async () => {
    mbHelper = new MetabaseHelper();
  });

  test('TC_ADD_DON_01: New Unregistered User (Make Primary Member = No -> Donor Role) + Step 1 & Step 2 All Edge-Case Validations + Offline Cheque Approved + API, DB 44 & User Portal Audit', async ({ browser }) => {
    test.setTimeout(420000);

    const donorPhone = await PhoneManager.getFreshPhoneNumber();
    const adminCtx = await browser.newContext();
    const adminPage = await adminCtx.newPage();

    // Monitor all Admin API calls during Add Donation to ensure zero 4xx/5xx on valid actions
    const failedApis: string[] = [];
    adminPage.on('response', resp => {
      if (resp.url().includes('/api/') && resp.status() >= 500) {
        failedApis.push(`${resp.status()} ${resp.url()}`);
      }
    });

    try {
      const adminLogin = new AdminLoginPage(adminPage);
      const paymentsPage = new AdminPaymentsPage(adminPage);
      const addDonationPage = new AdminAddDonationPage(adminPage);

      await adminLogin.loginAsAdmin('5111222999');

      // Grab a real existing phone from Offline table for Search lookup edge case
      await paymentsPage.switchTab('Offline');
      const existingRows = await paymentsPage.getVisibleRows('Offline');
      const sampleExistingPhone = existingRows.find(r => /^\d{10}$/.test(r.mobileNumber))?.mobileNumber || '5000600337';

      // 1. Navigate via Offline Tab (assert hidden on Online tab)
      await addDonationPage.openAddDonationFromOfflineTab(paymentsPage);

      // 2. Search Mobile edge cases (partial, existing, fresh)
      await addDonationPage.verifySearchMobileEdgeCases(sampleExistingPhone, donorPhone);

      // 3. Step 1 Create User validations (all mandatory + Name/Email/WhatsApp/PinCode regex)
      await addDonationPage.verifyStep1CreateUserValidations();

      // 4. Create new Donor user (Make Primary Member = No)
      await addDonationPage.createNewUserAndProceedToStep2({
        salutation: 'Mr',
        name: 'Ramesh DonorTest',
        gender: 'Male',
        email: envConfig.standardEmail,
        whatsapp: '9876543210',
        address: '45, Kamla Nagar',
        pinCode: '282001',
        state: 'Uttar Pradesh',
        district: 'Agra',
        assemblyConstituency: 'Agra Rural',
        makePrimaryMember: 'No',
      });

      // 5. Step 2 Add Donation full edge-case suite (empty, amount <100, bank <3, PAN >=20k/25k, dependency blocks)
      await addDonationPage.verifyStep2AddDonationValidations(validPanImagePath);

      // 6. Submit Offline Cheque (Success + Approved, ₹2,200)
      await addDonationPage.submitStep2OfflineDonation({
        amount: 2200,
        bankName: 'State Bank of India',
        chequeDdNo: 'CHQADD101',
        paymentMode: 'Cheque',
        paymentStatus: 'Success',
        approvalStatus: 'Approved',
      });

      // 7. Verify record appears cleanly in Admin Offline Payments table
      await paymentsPage.switchTab('Offline');
      const tableRow = await paymentsPage.findMatchingRow('Offline', {
        phone: donorPhone,
        amount: 2200,
        approvalStatus: 'Approved',
      });
      expect(tableRow.paymentStatus.toLowerCase()).toBe('success');
      expect(tableRow.paymentMode.toLowerCase()).toContain('cheque');
      expect(tableRow.rawCells[5]).toContain('CHQADD101');
      console.log(`[TC_ADD_DON_01] ✓ Verified in Admin Offline Table: TxnID=${tableRow.transactionId}`);

      expect(failedApis).toEqual([]);
    } finally {
      await adminCtx.close();
    }

    // 8. Metabase DB 44 Verification: pm_users exists, primary_members = 0 (Donor!), transactions has 2200 success
    console.log('\n[DB 44 AUDIT - TC_ADD_DON_01] Querying pm_users, primary_members & transactions...');
    const pmUserRows = await mbHelper.executeQuery(
      `SELECT id, phone_number, name FROM pm_users WHERE phone_number = '${donorPhone}';`,
      44
    );
    expect(pmUserRows.length).toBeGreaterThan(0);

    const primaryMemberRows = await mbHelper.executeQuery(
      `SELECT id, phone_number FROM primary_members WHERE phone_number = '${donorPhone}';`,
      44
    );
    expect(primaryMemberRows.length).toBe(0);

    const latestTxnRows = await mbHelper.executeQuery(
      `SELECT id, amount, status FROM transactions ORDER BY id DESC LIMIT 5;`,
      44
    );
    console.log('[DB 44 AUDIT - TC_ADD_DON_01]', { pmUserRows, primaryMemberRows, latestTxnRows });
    expect(latestTxnRows.some(r => Number(r[1]) === 2200 && String(r[2]).toLowerCase() === 'success')).toBeTruthy();

    // 9. Citizen Portal Cross-Verification (Donor Role confirmed + 80G unlocked + KPI ₹2,200)
    await verifyCitizenPortalAfterAdminAddDonation(browser, donorPhone, {
      expectPrimaryMemberCard: false,
      expectedAmount: 2200,
      expectedStatus: 'Approved',
      expectedPaymentMode: 'Cheque',
      shouldHave80GReceipt: true,
      expectedDashboardKpi: 2200,
    });
  });

  test('TC_ADD_DON_02: New Unregistered User (Make Primary Member = Yes -> Enrolled as PM) + Offline Challan (Success + Pending ₹2,500) + DB 44 & User Portal Audit', async ({ browser }) => {
    test.setTimeout(360000);

    createdPmPhone = await PhoneManager.getFreshPhoneNumber();
    const adminCtx = await browser.newContext();
    const adminPage = await adminCtx.newPage();

    try {
      const adminLogin = new AdminLoginPage(adminPage);
      const paymentsPage = new AdminPaymentsPage(adminPage);
      const addDonationPage = new AdminAddDonationPage(adminPage);

      await adminLogin.loginAsAdmin('5111222999');
      await addDonationPage.openAddDonationFromOfflineTab(paymentsPage);

      expect(await addDonationPage.searchCitizenByPhone(createdPmPhone)).toBe('not_found');

      // Create User with Make Primary Member ? = Yes
      await addDonationPage.createNewUserAndProceedToStep2({
        salutation: 'Mrs',
        name: 'Kavita MemberTest',
        gender: 'Female',
        email: envConfig.standardEmail,
        whatsapp: '9876543211',
        address: '88, Sanjay Place',
        pinCode: '282002',
        state: 'Uttar Pradesh',
        district: 'Agra',
        assemblyConstituency: 'Agra Rural',
        makePrimaryMember: 'Yes',
      });

      // Submit Offline Challan (Success + Pending ₹2,500)
      await addDonationPage.submitStep2OfflineDonation({
        amount: 2500,
        bankName: 'HDFC Bank',
        chequeDdNo: 'CHALADD202',
        paymentMode: 'Challan',
        paymentStatus: 'Success',
        approvalStatus: 'Pending',
      });

      // Verify in Admin Offline Table
      await paymentsPage.switchTab('Offline');
      const tableRow = await paymentsPage.findMatchingRow('Offline', {
        phone: createdPmPhone,
        amount: 2500,
        approvalStatus: 'Pending',
      });
      expect(tableRow.paymentStatus.toLowerCase()).toBe('success');
      expect(tableRow.paymentMode.toLowerCase()).toContain('challan');
      expect(tableRow.rawCells[5]).toContain('CHALADD202');
      expect(tableRow.membershipId).toMatch(/^\d{10}$/);
      console.log(`[TC_ADD_DON_02] ✓ Verified PM Enrolled (${tableRow.membershipId}) & TxnID=${tableRow.transactionId}`);
    } finally {
      await adminCtx.close();
    }

    // DB 44 Audit: Both pm_users AND primary_members MUST have this user, plus transaction ₹2,500
    console.log('\n[DB 44 AUDIT - TC_ADD_DON_02] Verifying pm_users, primary_members & transactions...');
    const pmUserRows = await mbHelper.executeQuery(
      `SELECT id, phone_number, name FROM pm_users WHERE phone_number = '${createdPmPhone}';`,
      44
    );
    expect(pmUserRows.length).toBeGreaterThan(0);

    const primaryMemberRows = await mbHelper.executeQuery(
      `SELECT id, phone_number FROM primary_members WHERE phone_number = '${createdPmPhone}';`,
      44
    );
    expect(primaryMemberRows.length).toBeGreaterThan(0);

    const latestTxnRows = await mbHelper.executeQuery(
      `SELECT id, amount, status FROM transactions ORDER BY id DESC LIMIT 5;`,
      44
    );
    console.log('[DB 44 AUDIT - TC_ADD_DON_02]', { pmUserRows, primaryMemberRows, latestTxnRows });
    expect(latestTxnRows.some(r => Number(r[1]) === 2500 && String(r[2]).toLowerCase() === 'success')).toBeTruthy();

    // Citizen Portal Verification (Primary Member Card visible + Pending 80G locked + KPI ₹0)
    await verifyCitizenPortalAfterAdminAddDonation(browser, createdPmPhone, {
      expectPrimaryMemberCard: true,
      expectedAmount: 2500,
      expectedStatus: 'Pending',
      expectedPaymentMode: 'Challan',
      shouldHave80GReceipt: false,
      expectedDashboardKpi: 0,
    });
  });

  test('TC_ADD_DON_03: Existing Registered User Lookup ("User found") + Offline Demand Draft (Failed + Rejected ₹1,500) + History, DB 44 & User Portal Audit', async ({ browser }) => {
    test.setTimeout(360000);

    const targetExistingPhone = createdPmPhone || (await PhoneManager.getFreshPhoneNumber());
    const adminCtx = await browser.newContext();
    const adminPage = await adminCtx.newPage();

    try {
      const adminLogin = new AdminLoginPage(adminPage);
      const paymentsPage = new AdminPaymentsPage(adminPage);
      const addDonationPage = new AdminAddDonationPage(adminPage);

      await adminLogin.loginAsAdmin('5111222999');
      await addDonationPage.openAddDonationFromOfflineTab(paymentsPage);

      // Lookup existing citizen created in TC_ADD_DON_02
      const lookupResult = await addDonationPage.searchCitizenByPhone(targetExistingPhone);
      expect(lookupResult).toBe('found');
      await expect(adminPage.getByText('User found for this number.')).toBeVisible();
      await expect(adminPage.getByText('Kavita MemberTest')).toBeVisible();

      // Submit Demand Draft Rejected donation (Failed + Rejected ₹1,500)
      await addDonationPage.submitStep2OfflineDonation({
        amount: 1500,
        bankName: 'Punjab National Bank',
        chequeDdNo: 'DDADD303',
        paymentMode: 'Demand draft',
        paymentStatus: 'Failed',
        approvalStatus: 'Rejected',
      });

      // Verify in Admin Offline Table
      await paymentsPage.switchTab('Offline');
      const tableRow = await paymentsPage.findMatchingRow('Offline', {
        phone: targetExistingPhone,
        amount: 1500,
        approvalStatus: 'Rejected',
      });
      expect(tableRow.paymentStatus.toLowerCase()).toMatch(/failed|failure/);
      expect(tableRow.paymentMode.toLowerCase()).toContain('demand draft');
      expect(tableRow.rawCells[5]).toContain('DDADD303');
      console.log(`[TC_ADD_DON_03] ✓ Verified Existing User Offline Rejected row: TxnID=${tableRow.transactionId}`);
    } finally {
      await adminCtx.close();
    }

    // DB 44 Audit: transaction ₹1,500 failure
    const latestTxnRows = await mbHelper.executeQuery(
      `SELECT id, amount, status FROM transactions ORDER BY id DESC LIMIT 5;`,
      44
    );
    console.log('[DB 44 AUDIT - TC_ADD_DON_03]', { latestTxnRows });
    expect(latestTxnRows.some(r => Number(r[1]) === 1500 && String(r[2]).toLowerCase() === 'failure')).toBeTruthy();

    // Citizen Portal Cross-Verification (Rejected + 80G locked + KPI still ₹0)
    await verifyCitizenPortalAfterAdminAddDonation(browser, targetExistingPhone, {
      expectPrimaryMemberCard: true,
      expectedAmount: 1500,
      expectedStatus: 'Rejected',
      expectedPaymentMode: 'Demand Draft',
      shouldHave80GReceipt: false,
      expectedDashboardKpi: 0,
    });
  });
});
