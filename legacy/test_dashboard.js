const { chromium } = require('c:/Users/haren/.gemini/antigravity/scratch/Saral_Sampark_Automation/node_modules/playwright-core');
const config = require('./config/config');
const otpService = require('./services/metabaseOtpService');
const fs = require('fs');
const path = require('path');

async function testDashboardWithCurrentPm() {
  const phone = '5000600103';
  const reportsDir = 'C:/Users/haren/.gemini/antigravity/scratch/BJP_Membership_Automation/reports';
  const screenshotsDir = 'C:/Users/haren/.gemini/antigravity/scratch/BJP_Membership_Automation/screenshots';

  const browser = await chromium.launch({
    channel: 'chrome',
    headless: false,
    args: ['--start-maximized', '--disable-blink-features=AutomationControlled']
  });

  const page = await browser.newPage();

  try {
    console.log('[1] Logging in with Phone:', phone);
    await page.goto(config.appUrl);
    await page.waitForTimeout(2000);

    const phoneInput = page.locator('input[type="tel"]').first();
    await phoneInput.fill(phone);

    const termCheckbox = page.locator('#termCondition');
    if (await termCheckbox.count() > 0 && !(await termCheckbox.isChecked())) await termCheckbox.check();

    const sendTime = Date.now();
    await page.locator('button:has-text("Send OTP")').click();
    await page.waitForTimeout(2000);

    const otp = await otpService.fetchOtp(phone, sendTime, 10, 2000);
    const digitInputs = page.locator('.otp-input');
    for (let i = 0; i < 6; i++) await digitInputs.nth(i).fill(otp[i]);
    await page.locator('button:has-text("Verify OTP")').click();
    await page.waitForTimeout(4000);

    console.log('[2] Landed on URL:', page.url());

    // If congrats popup is visible, click Okay
    const okayBtn = page.locator('button.role-success-button, [role="dialog"] button:has-text("Okay")').first();
    if (await okayBtn.count() > 0 && (await okayBtn.isVisible())) {
      console.log('Clicking "Okay" button on Congrats popup...');
      await okayBtn.click();
      await page.waitForTimeout(4000);
    }

    console.log('[3] Current URL after popup:', page.url());
    await page.screenshot({ path: path.join(screenshotsDir, 'dashboard_view.png'), fullPage: true });

    // Inspect the entire Dashboard
    const analysis = await page.evaluate(() => {
      const allLinks = Array.from(document.querySelectorAll('a[href]')).map(a => ({
        text: (a.innerText || '').trim(),
        href: a.href,
        target: a.target || '_self',
        className: a.className
      }));

      const allButtons = Array.from(document.querySelectorAll('button, [role="button"]')).map(b => ({
        text: (b.innerText || '').trim(),
        className: b.className,
        ariaLabel: b.getAttribute('aria-label') || ''
      })).filter(b => b.text.length > 0 || b.ariaLabel.length > 0);

      const headings = Array.from(document.querySelectorAll('h1, h2, h3, h4, h5, h6')).map(h => ({
        tag: h.tagName,
        text: h.innerText.trim()
      }));

      const navItems = Array.from(document.querySelectorAll('nav a, header a, .sidebar a, .nav-item, [role="tab"]')).map(n => ({
        text: (n.innerText || '').trim(),
        href: n.href || ''
      }));

      return {
        title: document.title,
        url: window.location.href,
        fullBodyText: document.body.innerText,
        headings,
        navItems,
        allLinks,
        allButtons: allButtons.slice(0, 40)
      };
    });

    console.log('\n======================================================');
    console.log(`DASHBOARD REACHED: ${analysis.url}`);
    console.log(`Title: ${analysis.title}`);
    console.log(`Headings:`, JSON.stringify(analysis.headings, null, 2));
    console.log(`Links found: ${analysis.allLinks.length}`);
    console.log(`Buttons found: ${analysis.allButtons.length}`);
    console.log('Sample Body text:\n', analysis.fullBodyText.slice(0, 1500));
    console.log('======================================================\n');

    fs.writeFileSync(path.join(reportsDir, 'dashboard_data.json'), JSON.stringify(analysis, null, 2));
    console.log('Saved dashboard audit to reports/dashboard_data.json');

  } catch (err) {
    console.error('Error:', err);
    await page.screenshot({ path: path.join(screenshotsDir, 'dashboard_test_error.png') });
  } finally {
    console.log('Keeping open 15 seconds...');
    await page.waitForTimeout(15000);
    await browser.close();
  }
}

testDashboardWithCurrentPm().catch(console.error);
