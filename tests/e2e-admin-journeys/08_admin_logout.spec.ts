import { test, expect } from '@playwright/test';
import { AdminLoginPage } from '../../pages/AdminLoginPage';
import { envConfig } from '../../config/environment.config';

test.describe('BJP Membership Portal – Admin Logout E2E @admin @logout @regression', () => {
  test('TC_LOGOUT_ADM_01: Admin Sign Out -> Redirect to /admin/login & Protected Route Guard Verification', async ({ page }) => {
    test.setTimeout(120000);

    const adminLogin = new AdminLoginPage(page);
    await adminLogin.loginAsAdmin('5111222999');

    await adminLogin.logoutAsAdmin();
    expect(page.url()).toContain('/admin/login');

    // Verify protected Admin route redirects back to /admin/login after Sign Out
    await page.goto(`${envConfig.adminUrl.replace(/\/+$/, '')}/payments`, { waitUntil: 'domcontentloaded' });
    await page.waitForURL(/\/admin\/login/i, { timeout: 15000 });
    expect(page.url()).toContain('/admin/login');
    console.log('[TC_LOGOUT_ADM_01 ✓] Confirmed protected Admin route redirects to /admin/login after Sign Out.');
  });
});
