import { Page, Locator, expect } from '@playwright/test';
import { BasePage } from './BasePage';
import { envConfig } from '../config/environment.config';

export type ReportType = 'Monthly Donations Report' | 'Monthly Membership Report';

/**
 * Page Object Model for Admin Portal Reports (`/admin/reports`):
 * - Monthly Donations Report card & Send report modal
 * - Monthly Membership Report card & Send report modal
 */
export class AdminReportsPage extends BasePage {
  readonly reportsHeading: Locator;
  readonly donationsCard: Locator;
  readonly membershipCard: Locator;

  constructor(page: Page) {
    super(page);
    this.reportsHeading = page.locator('h1, h2, h3, h4, h5, h6, div, span').filter({ hasText: /^Reports$/ }).first();
    this.donationsCard = page.locator('div').filter({ hasText: /^Monthly Donations Report$/ }).first();
    this.membershipCard = page.locator('div').filter({ hasText: /^Monthly Membership Report$/ }).first();
  }

  async navigateToReports(): Promise<void> {
    console.log('[AdminReportsPage] Navigating to /admin/reports...');
    const targetUrl = `${envConfig.adminUrl.replace(/\/+$/, '')}/reports`;
    await this.page.goto(targetUrl, { waitUntil: 'domcontentloaded' });
    await this.page.waitForURL(/\/admin\/reports/i, { timeout: 25000 });
    await this.page.getByText('Monthly Donations Report').first().waitFor({ state: 'visible', timeout: 15000 });
    await this.page.waitForTimeout(1000);
    console.log('[AdminReportsPage] ✓ Landed on /admin/reports.');
  }

  async openReportModal(reportType: ReportType): Promise<Locator> {
    console.log(`[AdminReportsPage] Opening [${reportType}] modal...`);
    const titleEl = this.page.getByText(reportType, { exact: true }).first();
    const cardBtn = titleEl.locator('..').locator('button').first();
    if (await cardBtn.isVisible({ timeout: 2000 }).catch(() => false)) {
      await cardBtn.click();
    } else {
      await titleEl.click();
    }

    const dialog = this.page.locator('[role="dialog"]').last();
    await dialog.waitFor({ state: 'visible', timeout: 8000 });
    await expect(dialog.getByText('Send report').first()).toBeVisible({ timeout: 5000 });
    return dialog;
  }

  async selectMonthAndSend(
    dialog: Locator,
    monthShort: string,
    expectedEmail: string = envConfig.standardEmail
  ): Promise<{ apiStatus: number; apiUrl: string; toastText: string }> {
    await expect(dialog.getByText(expectedEmail).first()).toBeVisible({ timeout: 5000 });

    const monthBtn = dialog.locator(`button:text-is("${monthShort}"), div:text-is("${monthShort}"), span:text-is("${monthShort}")`).first();
    await monthBtn.click();
    await this.page.waitForTimeout(300);

    const apiPromise = this.page
      .waitForResponse(r => r.url().includes('/api/'), { timeout: 25000 })
      .catch(() => null);

    await dialog.locator('button:has-text("Send")').first().click();
    const resp = await apiPromise;
    await this.page.waitForTimeout(1500);

    const toastEl = this.page.locator('.Toastify__toast-body, .rs-message, [role="alert"]').first();
    const toastText = (await toastEl.isVisible({ timeout: 4000 }).catch(() => false))
      ? (await toastEl.innerText()).trim()
      : '';

    const apiStatus = resp ? resp.status() : 0;
    const apiUrl = resp ? resp.url() : '';
    console.log(`[AdminReportsPage] Send [${monthShort}] -> API [${apiUrl}] HTTP ${apiStatus} | Toast="${toastText}"`);

    await dialog.waitFor({ state: 'hidden', timeout: 8000 }).catch(() => {});
    return { apiStatus, apiUrl, toastText };
  }
}
