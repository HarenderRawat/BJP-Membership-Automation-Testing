import { Page, Locator, expect } from '@playwright/test';
import { envConfig } from '../config/environment.config';
import * as path from 'path';
import * as fs from 'fs';

export class BasePage {
  readonly page: Page;

  constructor(page: Page) {
    this.page = page;
  }

  /**
   * Navigates to a specific path or full URL.
   */
  async navigateTo(urlPath: string = ''): Promise<void> {
    const cleanBase = envConfig.baseUrl.replace(/\/+$/, '');
    const cleanPath = urlPath.replace(/^\/+/, '');
    const fullUrl = urlPath.startsWith('http') ? urlPath : `${cleanBase}/${cleanPath}`;
    console.log(`[BasePage] Navigating to: ${fullUrl}`);
    try {
      await this.page.goto(fullUrl, {
        waitUntil: 'domcontentloaded',
        timeout: envConfig.browser.navigationTimeout,
      });
    } catch (e: any) {
      if (e.message && e.message.includes('ERR_ABORTED')) {
        console.log('[BasePage] Navigation aborted by previous pending request, retrying after brief pause...');
        await this.page.waitForTimeout(1500);
        await this.page.goto(fullUrl, {
          waitUntil: 'domcontentloaded',
          timeout: envConfig.browser.navigationTimeout,
        });
      } else {
        throw e;
      }
    }
    await this.page.waitForTimeout(1000);
  }

  /**
   * Selects an option from a Material-UI (MUI) Dropdown select.
   */
  async selectMuiDropdown(triggerLocator: Locator, optionText: string): Promise<void> {
    console.log(`[BasePage] Selecting MUI dropdown option: "${optionText}"`);
    await triggerLocator.click();
    await this.page.waitForTimeout(500);

    const option = this.page
      .locator('li[role="option"], .MuiMenuItem-root')
      .filter({ hasText: new RegExp(`^\\s*${optionText}\\s*$`, 'i') })
      .first();

    if ((await option.count()) === 0) {
      // Fallback to partial text
      const partialOption = this.page
        .locator('li[role="option"], .MuiMenuItem-root')
        .filter({ hasText: optionText })
        .first();
      await partialOption.waitFor({ state: 'visible', timeout: 5000 });
      await partialOption.click();
    } else {
      await option.waitFor({ state: 'visible', timeout: 5000 });
      await option.click();
    }
    await this.page.waitForTimeout(800);
  }

  /**
   * Captures an evidence screenshot with timestamp.
   */
  async captureScreenshot(name: string): Promise<string> {
    const dir = envConfig.paths.screenshotsDir;
    if (!fs.existsSync(dir)) fs.mkdirSync(dir, { recursive: true });

    const filename = `${name.replace(/[^a-zA-Z0-9_-]/g, '_')}_${Date.now()}.png`;
    const targetPath = path.join(dir, filename);
    try {
      await this.page.screenshot({ path: targetPath, fullPage: true, animations: 'disabled', timeout: 10000 });
      console.log(`[BasePage] Screenshot captured: ${targetPath}`);
    } catch (err: any) {
      console.warn(`[BasePage] Non-fatal screenshot warning for "${name}": ${err.message}`);
    }
    return targetPath;
  }

  /**
   * Gets the current URL.
   */
  getCurrentUrl(): string {
    return this.page.url();
  }

  /**
   * Waits for a specific URL substring.
   */
  async waitForUrlPattern(pattern: RegExp | string, timeoutMs: number = 15000): Promise<void> {
    await this.page.waitForURL(pattern, { timeout: timeoutMs }).catch(() => {
      console.warn(`[BasePage] Warning: URL did not match pattern [${pattern}] within ${timeoutMs}ms. Current: ${this.page.url()}`);
    });
  }
}
