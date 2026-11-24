import { Page, Locator, expect, Download } from '@playwright/test';
import { BasePage } from './BasePage';

export interface ReferredMemberRecord {
  sNo: string;
  name: string;
  mobile: string;
  assembly: string;
  membershipNo: string;
  dateOfJoining: string;
}

export class ReferMemberPage extends BasePage {
  readonly heading: Locator;
  readonly downloadButton: Locator;
  readonly ownAcTab: Locator;
  readonly allTab: Locator;
  readonly noDataContainer: Locator;
  readonly table: Locator;
  readonly tableHeaders: Locator;
  readonly tableRows: Locator;

  constructor(page: Page) {
    super(page);
    this.heading = page.locator('h1, h2, h3, .heading').filter({ hasText: /REFERRED MEMBER/i }).first();
    this.downloadButton = page.locator('button.refer-download-btn, button:has-text("Download")').first();
    this.ownAcTab = page.locator('button, div, span').filter({ hasText: /^Own Assembly Constituency$/i }).first();
    this.allTab = page.locator('button, div, span').filter({ hasText: /^All$/i }).first();
    this.noDataContainer = page.locator(':text("No data available")').first();
    this.table = page.locator('table, .table-container, [role="table"]').first();
    this.tableHeaders = page.locator('th, tr th, .table-header');
    this.tableRows = page.locator('tbody tr, .table-row');
  }

  /**
   * Asserts the Refer Member page is loaded.
   */
  async assertPageLoaded(): Promise<void> {
    await expect(this.page).toHaveURL(/dashboard\/refer-member/, { timeout: 15000 });
    expect(this.page.url()).toContain('/dashboard/refer-member');
    await expect(this.heading).toBeVisible({ timeout: 10000 });
    console.log(`[ReferMemberPage] Verified Refer Member page URL: ${this.page.url()}`);
    await this.captureScreenshot('refer_member_page_loaded');
  }

  /**
   * Extracts total count from the heading e.g. "REFERRED MEMBER (3)" -> 3
   */
  async getReferredCount(): Promise<number> {
    const text = (await this.heading.innerText().catch(() => '')) || '';
    const match = text.match(/\((\d+)\)/);
    return match ? parseInt(match[1], 10) : 0;
  }

  /**
   * Switches to "Own Assembly Constituency" tab.
   */
  async selectOwnAcTab(): Promise<void> {
    await this.ownAcTab.click();
    await this.page.waitForTimeout(500);
    console.log('[ReferMemberPage] Switched to Own Assembly Constituency tab.');
  }

  /**
   * Switches to "All" tab.
   */
  async selectAllTab(): Promise<void> {
    await this.allTab.click();
    await this.page.waitForTimeout(500);
    console.log('[ReferMemberPage] Switched to All tab.');
  }

  /**
   * Triggers download and captures the Download event.
   */
  async downloadReport(): Promise<Download | null> {
    if (!(await this.downloadButton.isVisible())) {
      console.log('[ReferMemberPage] Download button not visible.');
      return null;
    }

    try {
      const downloadPromise = this.page.waitForEvent('download', { timeout: 10000 });
      await this.downloadButton.click();
      const download = await downloadPromise;
      console.log(`[ReferMemberPage] Download initiated: ${download.suggestedFilename()}`);
      return download;
    } catch (err) {
      console.log(`[ReferMemberPage] Download trigger note: ${err}`);
      return null;
    }
  }

  /**
   * Reads all table rows if members exist.
   */
  async getReferredMemberRows(): Promise<ReferredMemberRecord[]> {
    await this.tableRows.first().waitFor({ state: 'visible', timeout: 8000 }).catch(() => {});
    const rowCount = await this.tableRows.count();
    if (rowCount === 0) {
      return [];
    }

    const records: ReferredMemberRecord[] = [];
    for (let i = 0; i < rowCount; i++) {
      const row = this.tableRows.nth(i);
      const cells = await row.locator('td').allInnerTexts();
      if (cells.length >= 6) {
        records.push({
          sNo: cells[0]?.trim() || '',
          name: cells[1]?.trim() || '',
          mobile: cells[2]?.trim() || '',
          assembly: cells[3]?.trim() || '',
          membershipNo: cells[4]?.trim() || '',
          dateOfJoining: cells[5]?.trim() || '',
        });
      }
    }
    return records;
  }
}
