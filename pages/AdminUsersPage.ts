import { Page, Locator, expect } from '@playwright/test';
import { BasePage } from './BasePage';
import { envConfig } from '../config/environment.config';

export type AdminUserRoleFilter = 'Primary Member' | 'Volunteer' | 'Donor';
export type PrimaryMembershipStatusFilter = 'Active' | 'Cancelled' | 'Terminated';
export type VolunteerModeFilter = 'Online' | 'Offline';
export type UsersDateShortcut = 'Today' | 'Yesterday' | 'Last 7 Days';

export interface ParsedUserRow {
  rowIndex: number;
  name: string;
  membershipId: string;
  mobileNumber: string;
  email: string;
  role: string;
  membershipStatus: string;
  modeOfWork: string;
  workingHours: string;
  registrationDate: string;
  referralCount: string;
  rawCells: string[];
}

export interface EditUserPayload {
  title?: 'Mr' | 'Mrs' | 'Ms';
  name?: string;
  gender?: 'Male' | 'Female' | 'Other';
  email?: string;
  religion?: string;
  category?: string;
  caste?: string;
  education?: string;
  profession?: string;
  voterId?: string;
  address?: string;
  pinCode?: string;
  wardName?: string;
  whatsapp?: string;
  facebook?: string;
  instagram?: string;
  twitter?: string;
}

/**
 * Page Object Model for Admin Portal Users Section:
 * - Users Directory (`/admin/users`)
 * - User Information & Tabs (`/admin/users/info/:phone/:tab`)
 * - Edit Users (`/admin/users/edit/:phone`)
 */
export class AdminUsersPage extends BasePage {
  readonly usersSidebarLink: Locator;
  readonly usersHeaderTitle: Locator;
  readonly userCountBadge: Locator;
  readonly userCountInfoBtn: Locator;
  readonly downloadButton: Locator;
  readonly downloadInfoBtn: Locator;

  readonly phoneSearchInput: Locator;
  readonly roleCombobox: Locator;
  readonly membershipStatusCombobox: Locator;
  readonly modeOfWorkCombobox: Locator;
  readonly dateFilterInput: Locator;

  readonly tableHeaders: Locator;
  readonly tableRows: Locator;

  constructor(page: Page) {
    super(page);
    this.usersSidebarLink = page.locator('a[href="/admin/users"]').first();
    this.usersHeaderTitle = page.locator('h1, h2, h3, h4, h5, h6, div, span').filter({ hasText: /^Users$/ }).first();
    this.userCountBadge = page.locator('div, span').filter({ hasText: /^[\d,]+\s+users$/i }).first();
    this.userCountInfoBtn = this.userCountBadge.locator('..').locator('button').first();
    this.downloadButton = page.locator('button:has-text("Download")').first();
    this.downloadInfoBtn = this.downloadButton.locator('button').first();

    this.phoneSearchInput = page.locator('input[placeholder="Phone Number"]').first();
    this.roleCombobox = page.locator('[role="combobox"]').filter({ hasText: /Primary Member|Volunteer|Donor/i }).first();
    this.membershipStatusCombobox = page.locator('[role="combobox"]').filter({ hasText: /Membership status|Active|Cancelled|Terminated/i }).first();
    this.modeOfWorkCombobox = page.locator('[role="combobox"]').filter({ hasText: /Mode of work|Online|Offline/i }).first();
    this.dateFilterInput = page.locator('#date-range-picker input, input[placeholder*="From - To" i], input[aria-haspopup="dialog"][readonly]').first();

    this.tableHeaders = page.locator('table thead th');
    this.tableRows = page.locator('table tbody tr');
  }

  /**
   * Navigates to /admin/users and waits until table/empty state renders.
   */
  async navigateToUsers(): Promise<void> {
    console.log('[AdminUsersPage] Navigating to Admin Users (/admin/users)...');
    if (await this.usersSidebarLink.isVisible({ timeout: 3000 }).catch(() => false)) {
      await this.usersSidebarLink.click();
    } else {
      const targetUrl = `${envConfig.adminUrl.replace(/\/+$/, '')}/users`;
      await this.page.goto(targetUrl, { waitUntil: 'domcontentloaded' });
    }
    await this.page.waitForURL(/\/admin\/users/i, { timeout: 25000 });
    await this.waitForTableReady();
    console.log('[AdminUsersPage] ✓ Landed on /admin/users.');
  }

  /**
   * Waits for either table data rows or "No data available" empty state.
   */
  async waitForTableReady(): Promise<void> {
    await this.page.waitForLoadState('domcontentloaded');
    await Promise.race([
      this.tableRows.first().waitFor({ state: 'visible', timeout: 15000 }).catch(() => {}),
      this.page.getByText(/No data available/i).first().waitFor({ state: 'visible', timeout: 15000 }).catch(() => {}),
    ]);
    await this.page.waitForTimeout(800);
  }

  /**
   * Reads header user count pill number (e.g. "8,919 users" -> 8919).
   */
  async getDisplayedUsersCount(): Promise<number> {
    let text = '0 users';
    for (let attempt = 0; attempt < 2; attempt++) {
      try {
        text = await this.page.evaluate(() => {
          const matches = Array.from(document.querySelectorAll('span, div, p'))
            .map(el => (el.textContent || '').trim())
            .filter(t => /^[\d,]+\s*users$/i.test(t));
          return matches[0] || '0 users';
        });
        break;
      } catch {
        await this.page.waitForTimeout(500);
      }
    }
    const digits = text.replace(/[^\d]/g, '');
    return digits ? parseInt(digits, 10) : 0;
  }

  /**
   * Returns trimmed table header column names currently rendered.
   */
  async getTableHeaders(): Promise<string[]> {
    const raw = await this.tableHeaders.allInnerTexts();
    return raw.map(h => h.replace(/\s+/g, ' ').trim()).filter(Boolean);
  }

  /**
   * Switches Role filter dropdown ("Primary Member" | "Volunteer" | "Donor")
   * and captures the triggered `/api/v1/admin/users` status.
   */
  async selectRoleFilter(role: AdminUserRoleFilter): Promise<{ status: number; url: string }> {
    console.log(`[AdminUsersPage] Selecting Role filter: [${role}]...`);
    const apiPromise = this.page
      .waitForResponse(r => r.url().includes('/api/v1/admin/users'), { timeout: 20000 })
      .catch(() => null);

    // Role combobox may be an RSuite picker or MUI combobox
    const trigger = this.page
      .locator('.rs-picker-toggle, [role="combobox"]')
      .filter({ hasText: /Primary Member|Volunteer|Donor/i })
      .first();
    await trigger.click();
    await this.page.waitForTimeout(400);

    const opt = this.page
      .locator('[role="option"], .rs-picker-select-menu-item')
      .filter({ hasText: new RegExp(`^${role}$`, 'i') })
      .first();
    await opt.waitFor({ state: 'visible', timeout: 5000 });
    await opt.click();

    const resp = await apiPromise;
    await this.waitForTableReady();
    const res = { status: resp ? resp.status() : 0, url: resp ? resp.url() : '' };
    console.log(`[AdminUsersPage] ✓ Role=[${role}] -> API ${res.status}, Count=${await this.getDisplayedUsersCount()}`);
    return res;
  }

  /**
   * Selects secondary Membership status filter (only available when Role = Primary Member)
   * or clears it via inline X button.
   */
  async filterByMembershipStatus(status: PrimaryMembershipStatusFilter | 'Clear'): Promise<void> {
    console.log(`[AdminUsersPage] Filtering Membership status: [${status}]...`);
    const apiPromise = this.page
      .waitForResponse(r => r.url().includes('/api/v1/admin/users'), { timeout: 20000 })
      .catch(() => null);

    if (status === 'Clear') {
      const clearBtn = this.page
        .locator('[role="combobox"], .rs-picker')
        .filter({ hasText: /Active|Cancelled|Terminated|Membership status/i })
        .first()
        .locator('button[aria-label="Clear"], .rs-picker-clean')
        .first();
      if (await clearBtn.isVisible({ timeout: 2000 }).catch(() => false)) {
        await clearBtn.click();
        await apiPromise;
        await this.waitForTableReady();
      }
      return;
    }

    const combo = this.page
      .locator('[role="combobox"], .rs-picker-toggle')
      .filter({ hasText: /Membership status|Active|Cancelled|Terminated/i })
      .first();
    await combo.click();
    await this.page.waitForTimeout(400);

    const opt = this.page
      .locator('[role="option"], .rs-picker-select-menu-item')
      .filter({ hasText: new RegExp(`^${status}$`, 'i') })
      .first();
    await opt.waitFor({ state: 'visible', timeout: 5000 });
    await opt.click();
    await apiPromise;
    await this.waitForTableReady();
  }

  /**
   * Selects secondary Mode of work filter (only available when Role = Volunteer)
   * or clears it via inline X button.
   */
  async filterByModeOfWork(mode: VolunteerModeFilter | 'Clear'): Promise<void> {
    console.log(`[AdminUsersPage] Filtering Mode of work: [${mode}]...`);
    const apiPromise = this.page
      .waitForResponse(r => r.url().includes('/api/v1/admin/users'), { timeout: 20000 })
      .catch(() => null);

    if (mode === 'Clear') {
      const clearBtn = this.page
        .locator('[role="combobox"], .rs-picker')
        .filter({ hasText: /Online|Offline|Mode of work/i })
        .first()
        .locator('button[aria-label="Clear"], .rs-picker-clean')
        .first();
      if (await clearBtn.isVisible({ timeout: 2000 }).catch(() => false)) {
        await clearBtn.click();
        await apiPromise;
        await this.waitForTableReady();
      }
      return;
    }

    const combo = this.page
      .locator('[role="combobox"], .rs-picker-toggle')
      .filter({ hasText: /Mode of work|Online|Offline/i })
      .first();
    await combo.click();
    await this.page.waitForTimeout(400);

    const opt = this.page
      .locator('[role="option"], .rs-picker-select-menu-item')
      .filter({ hasText: new RegExp(`^${mode}$`, 'i') })
      .first();
    await opt.waitFor({ state: 'visible', timeout: 5000 });
    await opt.click();
    await apiPromise;
    await this.waitForTableReady();
  }

  /**
   * Filters by Phone Number (note: backend query fires automatically when 10 digits entered).
   */
  async searchByPhone(phone: string): Promise<{ apiFired: boolean; status: number; url: string }> {
    console.log(`[AdminUsersPage] Entering Phone search: "${phone}"...`);
    let apiStatus = 0;
    let apiUrl = '';
    const listener = (r: any) => {
      if (r.url().includes('/api/v1/admin/users')) {
        apiStatus = r.status();
        apiUrl = r.url();
      }
    };
    this.page.on('response', listener);

    await this.phoneSearchInput.click();
    await this.phoneSearchInput.fill(phone);
    await this.page.waitForTimeout(2500);
    await this.waitForTableReady();
    this.page.off('response', listener);

    return { apiFired: apiStatus > 0, status: apiStatus, url: apiUrl };
  }

  /**
   * Selects a Registration Date range preset ("Today" | "Yesterday" | "Last 7 Days")
   * and verifies disabled future dates inside the calendar popup.
   */
  async selectRegistrationDateShortcut(shortcut: UsersDateShortcut): Promise<{ rangeText: string; futureDisabledCount: number }> {
    console.log(`[AdminUsersPage] Opening Registration Date picker -> [${shortcut}]...`);
    await this.dateFilterInput.click();
    const popup = this.page.locator('.rs-picker-popup-daterange, [role="dialog"]').last();
    await popup.waitFor({ state: 'visible', timeout: 6000 });

    const futureDisabledCount = await popup.locator('.rs-calendar-table-cell-disabled, [aria-disabled="true"]').count();

    const apiPromise = this.page
      .waitForResponse(r => r.url().includes('/api/v1/admin/users'), { timeout: 20000 })
      .catch(() => null);

    await popup.locator(`button:text-is("${shortcut}")`).first().click({ force: true });
    await this.page.waitForTimeout(300);

    const okBtn = popup.locator('button:text-is("OK")').first();
    if (await okBtn.isVisible({ timeout: 1500 }).catch(() => false)) {
      await okBtn.click({ force: true });
    }
    await apiPromise;
    await popup.waitFor({ state: 'hidden', timeout: 5000 }).catch(() => {});
    await this.waitForTableReady();

    const rangeText = await this.dateFilterInput.inputValue().catch(() => '');
    console.log(`[AdminUsersPage] Date range="${rangeText}" | Future disabled cells=${futureDisabledCount}`);
    return { rangeText, futureDisabledCount };
  }

  /**
   * Clears Registration Date filter if active.
   */
  async clearRegistrationDate(): Promise<void> {
    const cleanBtn = this.page
      .locator('.rs-picker-daterange .rs-picker-clean, div:has(> input[aria-haspopup="dialog"][readonly]) .rs-picker-clean, div:has(> input[aria-haspopup="dialog"][readonly]) button')
      .last();
    if (await cleanBtn.isVisible({ timeout: 2000 }).catch(() => false)) {
      const apiPromise = this.page
        .waitForResponse(r => r.url().includes('/api/v1/admin/users'), { timeout: 15000 })
        .catch(() => null);
      await cleanBtn.click({ force: true });
      await apiPromise;
      await this.waitForTableReady();
    }
  }

  /**
   * Parses currently visible rows according to the active role column layout.
   */
  async getVisibleRows(role: AdminUserRoleFilter): Promise<ParsedUserRow[]> {
    const count = await this.tableRows.count();
    const parsed: ParsedUserRow[] = [];

    for (let i = 0; i < count; i++) {
      const rowText = (await this.tableRows.nth(i).innerText()).trim();
      if (/No data available/i.test(rowText) || rowText.length < 3) continue;

      const rawCells = (await this.tableRows.nth(i).locator('td').allInnerTexts()).map(c =>
        c.replace(/\s+/g, ' ').trim()
      );
      if (rawCells.length < 5) continue;

      if (role === 'Primary Member') {
        parsed.push({
          rowIndex: i,
          name: rawCells[0] || '',
          membershipId: rawCells[1] || '',
          mobileNumber: rawCells[2] || '',
          email: rawCells[3] || '',
          role: rawCells[4] || '',
          membershipStatus: rawCells[5] || '',
          modeOfWork: '',
          workingHours: '',
          registrationDate: rawCells[6] || '',
          referralCount: rawCells[7] || '0',
          rawCells,
        });
      } else if (role === 'Volunteer') {
        parsed.push({
          rowIndex: i,
          name: rawCells[0] || '',
          membershipId: '',
          mobileNumber: rawCells[1] || '',
          email: rawCells[2] || '',
          role: rawCells[5] || '',
          membershipStatus: '',
          modeOfWork: rawCells[3] || '',
          workingHours: rawCells[4] || '',
          registrationDate: rawCells[6] || '',
          referralCount: '',
          rawCells,
        });
      } else {
        parsed.push({
          rowIndex: i,
          name: rawCells[0] || '',
          membershipId: '',
          mobileNumber: rawCells[1] || '',
          email: rawCells[2] || '',
          role: rawCells[3] || '',
          membershipStatus: '',
          modeOfWork: '',
          workingHours: '',
          registrationDate: rawCells[4] || '',
          referralCount: '',
          rawCells,
        });
      }
    }
    return parsed;
  }

  /**
   * Verifies Download List modal empty & invalid email validations, then submits a valid export request.
   */
  async verifyDownloadListModalAndExport(email: string = envConfig.standardEmail): Promise<void> {
    console.log(`[AdminUsersPage] Testing Download List modal & validations (${email})...`);
    await expect(this.downloadButton).toBeEnabled({ timeout: 5000 });
    await this.downloadButton.click();

    const modal = this.page.locator('[role="dialog"]').filter({ hasText: 'Download List' }).last();
    await modal.waitFor({ state: 'visible', timeout: 8000 });

    const emailInput = modal.locator('input[placeholder="Please Enter Email ID"], input[type="email"], input').first();
    const modalDownloadBtn = modal.locator('button:has-text("Download")').last();

    // 1. Empty Email -> Download button disabled
    await emailInput.fill('');
    await emailInput.blur();
    await this.page.waitForTimeout(300);
    expect(await modalDownloadBtn.isDisabled()).toBeTruthy();

    // 2. Invalid Email ("abc") -> Inline "Invalid Email" + disabled
    await emailInput.fill('abc');
    await emailInput.blur();
    await this.page.waitForTimeout(300);
    const invalidMsg = await modal.getByText(/Invalid Email/i).isVisible().catch(() => false);
    console.log(`[Download Modal Edge Case] Empty disabled=true | "abc" Invalid Email visible=${invalidMsg}, disabled=${await modalDownloadBtn.isDisabled()}`);
    expect(await modalDownloadBtn.isDisabled()).toBeTruthy();

    // 3. Valid Email -> Enabled & HTTP 200/201
    await emailInput.fill(email);
    await this.page.waitForTimeout(400);
    await expect(modalDownloadBtn).toBeEnabled({ timeout: 5000 });

    const exportRespPromise = this.page
      .waitForResponse(r => r.url().includes('/api/') && /user|download|export/i.test(r.url()), { timeout: 25000 })
      .catch(() => null);

    await modalDownloadBtn.click();
    const resp = await exportRespPromise;
    if (resp) {
      console.log(`[AdminUsersPage] Users Export API [${resp.url()}] -> HTTP ${resp.status()}`);
      expect(resp.status()).toBeGreaterThanOrEqual(200);
      expect(resp.status()).toBeLessThan(300);
    }
    await modal.waitFor({ state: 'hidden', timeout: 10000 }).catch(() => {});
  }

  /**
   * Opens User Info view (/admin/users/info/:phone/contact) by clicking user Name on a row (or direct URL fallback).
   */
  async openUserInfo(phone: string, viaTableClick: boolean = true): Promise<void> {
    if (viaTableClick) {
      const targetRow = this.tableRows.filter({ hasText: phone }).first();
      await targetRow.waitFor({ state: 'visible', timeout: 10000 });
      await targetRow.locator('td').first().click();
    } else {
      await this.page.goto(`${envConfig.adminUrl.replace(/\/+$/, '')}/users/info/${phone}/contact`, {
        waitUntil: 'domcontentloaded',
      });
    }
    await this.page.waitForURL(new RegExp(`/admin/users/info/${phone}/`, 'i'), { timeout: 20000 });
    await this.page.getByText('User Information').first().waitFor({ state: 'visible', timeout: 15000 });
    await this.page.waitForTimeout(1200);
  }

  /**
   * Opens Edit Users form (/admin/users/edit/:phone) via table row Edit button or direct navigation.
   */
  async openUserEdit(phone: string, viaTableClick: boolean = true): Promise<void> {
    if (viaTableClick) {
      const targetRow = this.tableRows.filter({ hasText: phone }).first();
      await targetRow.waitFor({ state: 'visible', timeout: 10000 });
      await targetRow.locator('button:has-text("Edit"), a:has-text("Edit"), td:has-text("Edit")').last().click();
    } else {
      await this.page.goto(`${envConfig.adminUrl.replace(/\/+$/, '')}/users/edit/${phone}`, {
        waitUntil: 'domcontentloaded',
      });
    }
    await this.page.waitForURL(new RegExp(`/admin/users/edit/${phone}`, 'i'), { timeout: 20000 });
    await this.page.getByText('Edit Users').first().waitFor({ state: 'visible', timeout: 15000 });
    await this.page.waitForTimeout(1200);
  }

  /**
   * Clicks "Whitelist spammer" button on User Information card, captures any confirmation modal,
   * API call, and toast/button feedback.
   */
  async clickWhitelistSpammerAndAudit(): Promise<{
    hadConfirmModal: boolean;
    modalText: string;
    apiUrl: string;
    apiStatus: number;
    toastText: string;
    buttonStillVisible: boolean;
  }> {
    console.log('[AdminUsersPage] Auditing "Whitelist spammer" action...');
    const btn = this.page.locator('button:has-text("Whitelist spammer")').first();
    await expect(btn).toBeVisible({ timeout: 10000 });

    let apiUrl = '';
    let apiStatus = 0;
    const listener = (r: any) => {
      if (r.url().includes('/api/')) {
        apiUrl = r.url();
        apiStatus = r.status();
        console.log(`[Whitelist API] ${r.request().method()} ${apiUrl} -> HTTP ${apiStatus}`);
      }
    };
    this.page.on('response', listener);

    await btn.click();
    await this.page.waitForTimeout(1500);

    // Check if confirmation modal popped up
    const dialog = this.page.locator('[role="dialog"]').last();
    let hadConfirmModal = false;
    let modalText = '';
    if (await dialog.isVisible({ timeout: 2000 }).catch(() => false)) {
      hadConfirmModal = true;
      modalText = (await dialog.innerText()).replace(/\s+/g, ' ').trim();
      console.log(`[Whitelist Modal Detected]: "${modalText}"`);
      const confirmBtn = dialog.locator('button:has-text("Confirm"), button:has-text("Yes"), button:has-text("Whitelist"), button:has-text("Proceed"), button:has-text("Ok")').first();
      if (await confirmBtn.isVisible({ timeout: 2000 }).catch(() => false)) {
        await confirmBtn.click();
        await this.page.waitForTimeout(2000);
      }
    } else {
      await this.page.waitForTimeout(1500);
    }

    this.page.off('response', listener);

    const toastEl = this.page.locator('.Toastify__toast-body, .rs-message, [role="alert"]').first();
    const toastText = (await toastEl.isVisible({ timeout: 3000 }).catch(() => false))
      ? (await toastEl.innerText()).trim()
      : '';
    const buttonStillVisible = await btn.isVisible().catch(() => false);

    await this.captureScreenshot('admin_user_whitelist_spammer');
    return { hadConfirmModal, modalText, apiUrl, apiStatus, toastText, buttonStillVisible };
  }

  /**
   * Selects an RSuite / combobox dropdown option on the Edit Users page by visible label.
   */
  private async selectEditDropdown(labelName: string, optionText: string): Promise<void> {
    const combo = this.page.locator(`[role="combobox"][aria-label="${labelName}"], [role="combobox"]`).filter({
      hasText: new RegExp(`Select ${labelName}|^${optionText}$`, 'i'),
    }).first();
    const target = (await combo.count()) > 0
      ? combo
      : this.page.locator('label, span, div').filter({ hasText: new RegExp(`^${labelName}\\s*\\*?$`, 'i') }).first().locator('..').locator('[role="combobox"], .rs-picker-toggle').first();

    await target.scrollIntoViewIfNeeded();
    await target.click();
    await this.page.waitForTimeout(400);

    const searchBox = this.page.locator('.rs-picker-search-input input').last();
    if (await searchBox.isVisible({ timeout: 1000 }).catch(() => false)) {
      await searchBox.fill(optionText);
      await this.page.waitForTimeout(300);
    }

    const opt = this.page
      .locator('[role="option"], .rs-picker-select-menu-item')
      .filter({ hasText: new RegExp(`^${optionText}$`, 'i') })
      .first();
    await opt.waitFor({ state: 'visible', timeout: 5000 });
    await opt.click();
    await this.page.waitForTimeout(300);
  }

  /**
   * Tests all negative / format validations and read-only locks on `/admin/users/edit/:phone`
   * WITHOUT persisting bad data.
   */
  async verifyEditFormEdgeCases(): Promise<void> {
    console.log('\n[AdminUsersPage] === VERIFYING EDIT USERS EDGE CASES ===');

    // 1. Read-only / Disabled locks
    const mobileInput = this.page.locator('input[name="phone_number"], input[value^="5"], label:has-text("Mobile No.") + div input, div:has(> label:text-is("Mobile No. *")) input').first();
    const isMobileReadOnlyOrDisabled =
      (await mobileInput.isDisabled().catch(() => false)) ||
      (await mobileInput.getAttribute('readonly').catch(() => null)) !== null;

    const pcCombo = this.page.getByRole('combobox', { name: /Parliamentary Constituency/i }).first();
    const isPcDisabled =
      (await pcCombo.getAttribute('aria-disabled').catch(() => null)) === 'true' ||
      (await pcCombo.isDisabled().catch(() => false)) ||
      (await this.page.locator('.rs-picker-disabled').filter({ hasText: /Parliamentary Constituency/i }).count()) > 0;

    console.log(`[Edit Lock Checks] Mobile No. locked=${isMobileReadOnlyOrDisabled} | Parliamentary Constituency disabled=${isPcDisabled}`);
    expect(isMobileReadOnlyOrDisabled).toBeTruthy();

    // Backup original values so we restore them cleanly before Cancel
    const nameInput = this.page.locator('input[name="name"], div:has(> *:text-is("Name")) input').first();
    const emailInput = this.page.locator('input[name="email"], input[placeholder*="email" i], div:has(> *:text-is("Email")) input').first();
    const pinInput = this.page.locator('input[name="pin_code"], input[placeholder*="Pin" i], div:has(> *:text-is("Pin Code")) input').first();
    const whatsappInput = this.page.locator('input[name="whatsapp_number"], input[placeholder*="Whatsapp" i], div:has(> *:text-is("Whatsapp/Alternative Number")) input').first();

    const origName = await nameInput.inputValue();
    const origEmail = await emailInput.inputValue().catch(() => '');
    const origPin = await pinInput.inputValue().catch(() => '');
    const origWa = await whatsappInput.inputValue().catch(() => '');

    // 2. Empty Name -> "Name is required"
    await nameInput.fill('');
    await nameInput.blur();
    await this.page.waitForTimeout(300);
    await expect(this.page.getByText(/Name is required/i).first()).toBeVisible({ timeout: 5000 });

    // 3. Invalid Email -> "Enter a valid email"
    await emailInput.fill('bad-email');
    await emailInput.blur();
    await this.page.waitForTimeout(300);
    await expect(this.page.getByText(/Enter a valid email/i).first()).toBeVisible({ timeout: 5000 });

    // 4. Invalid Pin Code -> "Enter a valid 6-digit Pin Code"
    await pinInput.fill('12');
    await pinInput.blur();
    await this.page.waitForTimeout(300);
    await expect(this.page.getByText(/Enter a valid 6-digit Pin Code/i).first()).toBeVisible({ timeout: 5000 });

    // 5. Invalid WhatsApp -> "Please enter a valid WhatsApp number"
    await whatsappInput.fill('123');
    await whatsappInput.blur();
    await this.page.waitForTimeout(300);
    await expect(this.page.getByText(/Please enter a valid WhatsApp number/i).first()).toBeVisible({ timeout: 5000 });

    // Check Update button state quirk while errors are shown
    const updateDisabledWhileError = await this.page.locator('button:has-text("Update")').first().isDisabled();
    console.log(`[Edit Validation Quirks] All 4 field errors visible! Update disabled while invalid = ${updateDisabledWhileError}`);

    await this.captureScreenshot('admin_user_edit_validations');

    // Restore original fields so Cancel path stays clean
    await nameInput.fill(origName);
    if (origEmail) await emailInput.fill(origEmail);
    if (origPin) await pinInput.fill(origPin);
    if (origWa) await whatsappInput.fill(origWa);
  }

  /**
   * Applies updates on `/admin/users/edit/:phone` and submits via "Update", returning API result & toast.
   */
  async updateEditFormAndSave(payload: EditUserPayload): Promise<{ apiStatus: number; apiUrl: string; toastText: string }> {
    console.log(`[AdminUsersPage] Updating user profile: ${JSON.stringify(payload)}`);

    if (payload.title) {
      await this.selectEditDropdown('Title', payload.title);
    }
    if (payload.name !== undefined) {
      const nameInput = this.page.locator('input[name="name"], div:has(> *:text-is("Name")) input').first();
      await nameInput.fill(payload.name);
    }
    if (payload.gender) {
      await this.page.locator(`button:text-is("${payload.gender}")`).first().click();
    }
    if (payload.email !== undefined) {
      await this.page.locator('input[name="email"], div:has(> *:text-is("Email")) input').first().fill(payload.email);
    }
    if (payload.religion) {
      await this.selectEditDropdown('Religion', payload.religion);
    }
    if (payload.category) {
      await this.selectEditDropdown('Category', payload.category);
    }
    if (payload.caste !== undefined) {
      await this.page.locator('input[placeholder="Enter Caste"], input[name="caste"]').first().fill(payload.caste);
    }
    if (payload.education) {
      await this.selectEditDropdown('Education', payload.education);
    }
    if (payload.profession) {
      await this.selectEditDropdown('Profession', payload.profession);
    }
    if (payload.voterId !== undefined) {
      await this.page.locator('input[placeholder="Enter Voter Id"], input[name="voter_id"]').first().fill(payload.voterId);
    }
    if (payload.wardName !== undefined) {
      await this.page.locator('input[placeholder*="Ward" i], input[name="ward_name"]').first().fill(payload.wardName);
    }
    if (payload.whatsapp !== undefined) {
      await this.page.locator('input[name="whatsapp_number"], div:has(> *:text-is("Whatsapp/Alternative Number")) input').first().fill(payload.whatsapp);
    }
    if (payload.facebook !== undefined) {
      await this.page.locator('input[name="facebook"], div:has(> *:text-is("Facebook URL")) input').first().fill(payload.facebook);
    }

    await this.captureScreenshot('admin_user_edit_filled');

    const updateRespPromise = this.page
      .waitForResponse(
        r => r.url().includes('/api/') && (r.request().method() === 'PUT' || r.request().method() === 'PATCH' || r.request().method() === 'POST'),
        { timeout: 25000 }
      )
      .catch(() => null);

    await this.page.locator('button:has-text("Update")').first().click();
    const resp = await updateRespPromise;
    await this.page.waitForTimeout(2000);

    const toastEl = this.page.locator('.Toastify__toast-body, .rs-message, [role="alert"]').first();
    const toastText = (await toastEl.isVisible({ timeout: 3000 }).catch(() => false))
      ? (await toastEl.innerText()).trim()
      : '';

    const apiStatus = resp ? resp.status() : 0;
    const apiUrl = resp ? resp.url() : '';
    console.log(`[AdminUsersPage] Update API [${apiUrl}] -> HTTP ${apiStatus} | Toast="${toastText}" | URL=${this.page.url()}`);
    if (resp) {
      expect(apiStatus).toBeGreaterThanOrEqual(200);
      expect(apiStatus).toBeLessThan(300);
    }

    return { apiStatus, apiUrl, toastText };
  }
}
