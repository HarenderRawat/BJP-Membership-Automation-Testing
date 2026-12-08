import { Page, Locator, expect } from '@playwright/test';
import { BasePage } from './BasePage';
import { envConfig } from '../config/environment.config';

export type CancelStatusFilter = 'Pending' | 'Approved' | 'Rejected' | 'Terminated';
export type CancelDateShortcut = 'Today' | 'Yesterday' | 'Last 7 Days';

export interface ParsedCancelRequestRow {
  rowIndex: number;
  name: string;
  membershipId: string;
  mobileNumber: string;
  reason: string;
  requestDate: string;
  approvalStatus: string;
  actionText: string;
}

/**
 * Page Object Model for Admin Portal Cancellation Requests (`/admin/memberships_requests`):
 * - Total Requests Header & Pagination
 * - Search by Phone Number, Membership ID, Status, Request Date (From - To)
 * - Review (Approve / Reject) & View Modals
 * - Terminate Membership Modal (Search PM / Non-PM error, Reason & Termination)
 */
export class AdminCancellationRequestsPage extends BasePage {
  readonly phoneInput: Locator;
  readonly membershipIdInput: Locator;
  readonly statusCombobox: Locator;
  readonly dateFilterInput: Locator;
  readonly terminateMembershipButton: Locator;
  readonly tableHeaders: Locator;
  readonly tableRows: Locator;

  constructor(page: Page) {
    super(page);
    this.phoneInput = page.locator('input[name="phone_number"][placeholder="Phone Number"]').first();
    this.membershipIdInput = page.locator('input[name="membership_id"][placeholder="Membership Id"]').first();
    this.statusCombobox = page.locator('[role="combobox"], .rs-picker-toggle').filter({ hasText: /Select Status|Pending|Approved|Rejected|Terminated/i }).first();
    this.dateFilterInput = page.locator('input[placeholder="From - To"]').first();
    this.terminateMembershipButton = page.locator('button:has-text("Terminate Membership")').first();
    this.tableHeaders = page.locator('table thead th');
    this.tableRows = page.locator('table tbody tr');
  }

  async navigateToCancellationRequests(): Promise<void> {
    console.log('[AdminCancelPage] Navigating to /admin/memberships_requests...');
    const targetUrl = `${envConfig.adminUrl.replace(/\/+$/, '')}/memberships_requests`;
    await this.page.goto(targetUrl, { waitUntil: 'domcontentloaded' });
    await this.page.waitForURL(/\/admin\/memberships_requests/i, { timeout: 25000 });
    await this.waitForTableReady();
    console.log('[AdminCancelPage] ✓ Landed on /admin/memberships_requests.');
  }

  async waitForTableReady(): Promise<void> {
    await this.page.waitForLoadState('domcontentloaded');
    await Promise.race([
      this.tableRows.first().waitFor({ state: 'visible', timeout: 15000 }).catch(() => {}),
      this.page.getByText(/No data available/i).first().waitFor({ state: 'visible', timeout: 15000 }).catch(() => {}),
    ]);
    await this.page.waitForTimeout(800);
  }

  async getTotalRequestsCount(): Promise<number> {
    const text = await this.page.evaluate(() => {
      const m = document.body.innerText.match(/([\d,]+)\s*requests/i);
      return m ? m[1] : '0';
    });
    return parseInt(text.replace(/[^\d]/g, ''), 10) || 0;
  }

  async getTableHeaders(): Promise<string[]> {
    const raw = await this.tableHeaders.allInnerTexts();
    return raw.map(h => h.replace(/\s+/g, ' ').trim()).filter(Boolean);
  }

  async getVisibleRows(): Promise<ParsedCancelRequestRow[]> {
    const count = await this.tableRows.count();
    const rows: ParsedCancelRequestRow[] = [];
    for (let i = 0; i < count; i++) {
      const text = (await this.tableRows.nth(i).innerText()).trim();
      if (/No data available/i.test(text) || text.length < 3) continue;
      const cells = (await this.tableRows.nth(i).locator('td').allInnerTexts()).map(c => c.replace(/\s+/g, ' ').trim());
      if (cells.length < 7) continue;
      rows.push({
        rowIndex: i,
        name: cells[0],
        membershipId: cells[1],
        mobileNumber: cells[2],
        reason: cells[3],
        requestDate: cells[4],
        approvalStatus: cells[5],
        actionText: cells[6],
      });
    }
    return rows;
  }

  async searchByPhone(phone: string): Promise<void> {
    console.log(`[AdminCancelPage] Searching by Phone: "${phone}"...`);
    await this.phoneInput.fill('');
    await this.phoneInput.fill(phone);
    await this.page.waitForTimeout(2000);
    await this.waitForTableReady();
  }

  async searchByMembershipId(membershipId: string): Promise<void> {
    console.log(`[AdminCancelPage] Searching by Membership ID: "${membershipId}"...`);
    await this.membershipIdInput.fill('');
    await this.membershipIdInput.fill(membershipId);
    await this.page.waitForTimeout(2000);
    await this.waitForTableReady();
  }

  async filterByStatus(status: CancelStatusFilter | 'Clear'): Promise<void> {
    console.log(`[AdminCancelPage] Filtering by Status: [${status}]...`);
    if (status === 'Clear') {
      const clearBtn = this.page
        .locator('.rs-picker')
        .filter({ hasText: /Pending|Approved|Rejected|Terminated|Select Status/i })
        .first()
        .locator('.rs-picker-clean, button[aria-label="Clear"]')
        .first();
      if (await clearBtn.isVisible({ timeout: 2000 }).catch(() => false)) {
        await clearBtn.click();
        await this.waitForTableReady();
      }
      return;
    }

    await this.statusCombobox.click();
    await this.page.waitForTimeout(400);
    const opt = this.page
      .locator('[role="option"], .rs-picker-select-menu-item')
      .filter({ hasText: new RegExp(`^${status}$`, 'i') })
      .first();
    await opt.waitFor({ state: 'visible', timeout: 5000 });
    await opt.click();
    await this.waitForTableReady();
  }

  async selectRequestDateShortcut(shortcut: CancelDateShortcut): Promise<string> {
    console.log(`[AdminCancelPage] Selecting Request Date shortcut: [${shortcut}]...`);
    await this.dateFilterInput.click();
    const popup = this.page.locator('.rs-picker-popup-daterange, [role="dialog"]').last();
    await popup.waitFor({ state: 'visible', timeout: 5000 });

    await popup.locator(`button:text-is("${shortcut}")`).first().click({ force: true });
    await this.page.waitForTimeout(300);

    const okBtn = popup.locator('button:text-is("OK")').first();
    if (await okBtn.isVisible({ timeout: 1500 }).catch(() => false)) {
      await okBtn.click({ force: true });
    }
    await popup.waitFor({ state: 'hidden', timeout: 5000 }).catch(() => {});
    await this.waitForTableReady();
    return await this.dateFilterInput.inputValue().catch(() => '');
  }

  async clearRequestDate(): Promise<void> {
    const cleanBtn = this.page
      .locator('.rs-picker-daterange .rs-picker-clean, div:has(> input[placeholder="From - To"]) .rs-picker-clean, div:has(> input[placeholder="From - To"]) button')
      .last();
    if (await cleanBtn.isVisible({ timeout: 2000 }).catch(() => false)) {
      await cleanBtn.click({ force: true });
      await this.waitForTableReady();
    }
  }

  /**
   * Clicks Review or View in the Action column of rowIndex and returns the opened dialog.
   */
  async openRowActionModal(rowIndex: number = 0): Promise<Locator> {
    const actionCell = this.tableRows.nth(rowIndex).locator('td').last();
    const clickable = actionCell.locator('button, a, span').first();
    if (await clickable.isVisible({ timeout: 2000 }).catch(() => false)) {
      await clickable.click();
    } else {
      await actionCell.click();
    }
    const dialog = this.page.locator('[role="dialog"]').last();
    await dialog.waitFor({ state: 'visible', timeout: 8000 });
    return dialog;
  }

  /**
   * Approves or Rejects a Pending cancellation request inside the Review modal.
   */
  async submitReviewDecision(decision: 'Approve' | 'Reject', remarks?: string): Promise<{ apiStatus: number; toastText: string }> {
    const dialog = this.page.locator('[role="dialog"]').last();
    await dialog.waitFor({ state: 'visible', timeout: 5000 });

    if (remarks) {
      const textarea = dialog.locator('textarea, input[type="text"]').first();
      if (await textarea.isVisible({ timeout: 1500 }).catch(() => false)) {
        await textarea.fill(remarks);
      }
    }

    const apiPromise = this.page
      .waitForResponse(r => r.url().includes('/api/') && (r.request().method() === 'POST' || r.request().method() === 'PUT' || r.request().method() === 'PATCH'), { timeout: 20000 })
      .catch(() => null);

    await dialog.locator(`button:has-text("${decision}")`).first().click();
    const resp = await apiPromise;
    await this.page.waitForTimeout(1500);

    const toastEl = this.page.locator('.Toastify__toast-body, .rs-message, [role="alert"]').first();
    const toastText = (await toastEl.isVisible({ timeout: 3000 }).catch(() => false))
      ? (await toastEl.innerText()).trim()
      : '';
    const apiStatus = resp ? resp.status() : 0;

    console.log(`[AdminCancelPage] Review [${decision}] -> API HTTP ${apiStatus}, Toast="${toastText}"`);
    await dialog.waitFor({ state: 'hidden', timeout: 8000 }).catch(() => {});
    await this.waitForTableReady();
    return { apiStatus, toastText };
  }

  /**
   * Opens the Terminate Membership modal and searches a mobile number.
   */
  async searchPhoneInTerminateModal(phone: string): Promise<{ dialog: Locator; apiStatus: number; modalText: string; toastText: string }> {
    const dialog = this.page.locator('[role="dialog"]').last();
    if (!(await dialog.isVisible({ timeout: 1500 }).catch(() => false))) {
      await this.terminateMembershipButton.click();
      await dialog.waitFor({ state: 'visible', timeout: 8000 });
    }

    const modalPhone = dialog.locator('input[name="phone_number"], input[placeholder="Phone Number"]').first();
    await modalPhone.fill('');
    await modalPhone.fill(phone);

    const apiPromise = this.page
      .waitForResponse(r => r.url().includes('/api/'), { timeout: 15000 })
      .catch(() => null);

    await dialog.locator('button:has-text("Search")').first().click();
    const resp = await apiPromise;
    await this.page.waitForTimeout(1000);

    const toastEl = this.page.locator('.Toastify__toast-body, .rs-message, [role="alert"]').first();
    const toastText = (await toastEl.isVisible({ timeout: 2500 }).catch(() => false))
      ? (await toastEl.innerText()).trim()
      : '';
    const modalText = (await dialog.innerText()).replace(/\s+/g, ' ').trim();
    const apiStatus = resp ? resp.status() : 0;
    console.log(`[Terminate Modal Search "${phone}"] -> API ${apiStatus} | Toast="${toastText}" | Modal="${modalText.slice(0, 180)}"`);
    return { dialog, apiStatus, modalText, toastText };
  }

  /**
   * Enters termination reason and clicks Terminate inside the opened Terminate Membership modal.
   */
  async confirmTerminationWithReason(reason: string): Promise<{ apiStatus: number; toastText: string }> {
    const dialog = this.page.locator('[role="dialog"]').last();
    const reasonField = dialog.locator('textarea, input[placeholder*="reason" i], input[name*="reason" i]').first();
    await reasonField.waitFor({ state: 'visible', timeout: 5000 });
    await reasonField.fill(reason);

    const apiPromise = this.page
      .waitForResponse(r => r.url().includes('/api/') && (r.request().method() === 'POST' || r.request().method() === 'PUT' || r.request().method() === 'PATCH'), { timeout: 20000 })
      .catch(() => null);

    const terminateBtn = dialog.locator('button:has-text("Submit"), button:has-text("Terminate")').last();
    await terminateBtn.click();

    const confirmBtn = this.page.locator('[role="dialog"] button:has-text("Confirm")').last();
    await confirmBtn.waitFor({ state: 'visible', timeout: 5000 });
    await confirmBtn.click();

    const resp = await apiPromise;
    await this.page.waitForTimeout(1500);

    const toastEl = this.page.locator('.Toastify__toast-body, .rs-message, [role="alert"]').first();
    const toastText = (await toastEl.isVisible({ timeout: 3000 }).catch(() => false))
      ? (await toastEl.innerText()).trim()
      : '';
    const apiStatus = resp ? resp.status() : 0;

    console.log(`[Terminate Confirm] -> API HTTP ${apiStatus}, Toast="${toastText}"`);
    await dialog.waitFor({ state: 'hidden', timeout: 8000 }).catch(() => {});
    await this.waitForTableReady();
    return { apiStatus, toastText };
  }
}
