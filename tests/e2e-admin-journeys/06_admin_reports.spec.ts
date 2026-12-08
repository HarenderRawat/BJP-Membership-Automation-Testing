import { test, expect } from '@playwright/test';
import { AdminLoginPage } from '../../pages/AdminLoginPage';
import { AdminReportsPage } from '../../pages/AdminReportsPage';
import { metabaseHelper } from '../../utils/metabase-helper';
import { envConfig } from '../../config/environment.config';

test.describe.serial('BJP Membership Portal – Admin Reports E2E (Monthly Donations & Monthly Membership Reports + DB Audit) @admin @reports @regression', () => {
  test('TC_REP_ADM_01: Monthly Donations Report & Monthly Membership Report – Modal UI, Month Selection, Send Email API & DB 44 Monthly Audit', async ({ page }) => {
    test.setTimeout(180000);

    const adminLogin = new AdminLoginPage(page);
    const reportsPage = new AdminReportsPage(page);

    await adminLogin.loginAsAdmin('5111222999');
    await reportsPage.navigateToReports();

    await expect(page.getByText('Monthly Donations Report').first()).toBeVisible();
    await expect(page.getByText('Monthly Membership Report').first()).toBeVisible();

    // 1. Monthly Donations Report -> Send for Dec
    const donDialog = await reportsPage.openReportModal('Monthly Donations Report');
    await expect(donDialog.getByText(/Monthly Donation Report/i).first()).toBeVisible();
    const donRes = await reportsPage.selectMonthAndSend(donDialog, 'Dec', envConfig.standardEmail);
    expect(donRes.apiStatus).toBeGreaterThanOrEqual(200);
    expect(donRes.apiStatus).toBeLessThan(300);

    // 2. Monthly Membership Report -> Send for Dec
    const memDialog = await reportsPage.openReportModal('Monthly Membership Report');
    await expect(memDialog.getByText(/Monthly Membership Report/i).first()).toBeVisible();
    const memRes = await reportsPage.selectMonthAndSend(memDialog, 'Dec', envConfig.standardEmail);
    expect(memRes.apiStatus).toBeGreaterThanOrEqual(200);
    expect(memRes.apiStatus).toBeLessThan(300);

    // 3. DB 44 Monthly Audit (Dec 2026 Donations & New Primary Members)
    const dbId = envConfig.metabase.driveDatabaseId;
    const decTxnRows = await metabaseHelper.executeQuery(
      `SELECT id, amount, status FROM transactions
       WHERE created_at >= '2026-12-01T00:00:00Z' AND created_at < '2027-01-01T00:00:00Z'
       ORDER BY id DESC LIMIT 10;`,
      dbId
    );
    const decPmRows = await metabaseHelper.executeQuery(
      `SELECT id, membership_id, phone_number FROM primary_members
       WHERE created_at >= '2026-12-01T00:00:00Z' AND created_at < '2027-01-01T00:00:00Z'
       ORDER BY id DESC LIMIT 10;`,
      dbId
    );
    console.log('[DB 44 Dec 2026 Donations sample]:', decTxnRows.length, decTxnRows.slice(0, 3));
    console.log('[DB 44 Dec 2026 New PMs sample]:', decPmRows.length, decPmRows.slice(0, 3));
    expect(decTxnRows.length).toBeGreaterThan(0);
    expect(decPmRows.length).toBeGreaterThan(0);

    await reportsPage.captureScreenshot('admin_reports_complete');
  });
});
