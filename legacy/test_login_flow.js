const { chromium } = require('c:/Users/haren/.gemini/antigravity/scratch/Saral_Sampark_Automation/node_modules/playwright-core');
const otpService = require('./services/metabaseOtpService');
const config = require('./config/config');

async function testLoginFlow() {
  const phone = '5000600101';
  console.log(`[TEST] Starting Login Flow test for phone: ${phone}`);

  const browser = await chromium.launch({
    channel: 'chrome',
    headless: false,
    args: [
      '--start-maximized',
      '--disable-blink-features=AutomationControlled',
      '--no-default-browser-check'
    ]
  });

  const page = await browser.newPage();

  try {
    console.log('[1] Navigating to target URL...');
    await page.goto(config.appUrl, { waitUntil: 'load', timeout: 45000 });
    await page.waitForTimeout(2000);

    console.log('[2] Entering phone number...');
    const phoneInput = page.locator('input[type="tel"], input.login-mobile-input').first();
    await phoneInput.waitFor({ state: 'visible', timeout: 10000 });
    await phoneInput.click();
    await phoneInput.fill('');
    await phoneInput.pressSequentially(phone, { delay: 50 });

    // Check checkbox if present and not checked
    const termCheckbox = page.locator('#termCondition, input[type="checkbox"]').first();
    if (await termCheckbox.count() > 0) {
      const isChecked = await termCheckbox.isChecked();
      if (!isChecked) {
        console.log('[2b] Checking terms checkbox...');
        await termCheckbox.check();
      }
    }

    const sendTime = Date.now();
    console.log('[3] Clicking Send OTP button...');
    const sendOtpBtn = page.locator('button:has-text("Send OTP"), button.login-btn').first();
    await sendOtpBtn.click();

    console.log('[4] Waiting for OTP via Metabase...');
    await page.waitForTimeout(3000); // give server 3s to write to sms_logs

    const otp = await otpService.fetchOtp(phone, sendTime, 15, 2000);
    console.log(`[5] Received OTP: ${otp}`);

    // Wait and inspect the OTP input element(s)
    await page.waitForTimeout(1000);
    await page.screenshot({ path: 'C:/Users/haren/.gemini/antigravity/scratch/BJP_Membership_Automation/otp_screen.png' });

    // Inspect inputs on the OTP screen
    const otpInputs = await page.evaluate(() => {
      return Array.from(document.querySelectorAll('input')).map(i => ({
        type: i.type,
        id: i.id,
        className: i.className,
        maxLength: i.maxLength,
        placeholder: i.placeholder
      }));
    });
    console.log('OTP screen inputs:', JSON.stringify(otpInputs, null, 2));

    const buttons = await page.evaluate(() => {
      return Array.from(document.querySelectorAll('button')).map(b => ({
        type: b.type,
        className: b.className,
        text: (b.innerText || b.textContent || '').trim()
      }));
    });
    console.log('OTP screen buttons:', JSON.stringify(buttons, null, 2));

    // Fill OTP
    if (otpInputs.length >= 6) {
      console.log('[6] Detected multi-box OTP input. Filling digits...');
      const digitInputs = page.locator('input[type="text"], input[type="tel"], input[type="number"]');
      for (let i = 0; i < 6; i++) {
        await digitInputs.nth(i).fill(otp[i]);
      }
    } else {
      console.log('[6] Detected single OTP input. Filling OTP...');
      const singleOtpInput = page.locator('input[placeholder*="OTP" i], input[type="text"], input[type="tel"], input[type="number"]').last();
      await singleOtpInput.fill(otp);
    }

    await page.waitForTimeout(1000);

    // Submit OTP
    console.log('[7] Submitting OTP...');
    const submitBtn = page.locator('button:has-text("Submit"), button:has-text("Verify"), button:has-text("Login"), button.login-btn').first();
    await submitBtn.click();

    await page.waitForTimeout(5000);
    console.log('Post-login URL:', page.url());
    await page.screenshot({ path: 'C:/Users/haren/.gemini/antigravity/scratch/BJP_Membership_Automation/post_login_screen.png' });
    console.log('[TEST] Post-login screen screenshot captured.');

  } catch (err) {
    console.error('[TEST ERROR]:', err);
    await page.screenshot({ path: 'C:/Users/haren/.gemini/antigravity/scratch/BJP_Membership_Automation/error_screen.png' });
  } finally {
    console.log('Done test. Keeping open 5 seconds before close...');
    await page.waitForTimeout(5000);
    await browser.close();
  }
}

testLoginFlow().catch(console.error);
