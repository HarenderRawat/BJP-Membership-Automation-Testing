const { chromium } = require('c:/Users/haren/.gemini/antigravity/scratch/Saral_Sampark_Automation/node_modules/playwright-core');
const config = require('./config/config');
const otpService = require('./services/metabaseOtpService');

async function checkPhoneState() {
  const phone = '5000600103';
  const browser = await chromium.launch({
    channel: 'chrome',
    headless: false,
    args: ['--start-maximized', '--disable-blink-features=AutomationControlled']
  });

  const page = await browser.newPage();
  await page.goto(config.appUrl);
  await page.waitForTimeout(1000);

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

  console.log('Current URL for 5000600103:', page.url());
  const bodyText = await page.innerText('body');
  console.log('Body Text snippet:\n', bodyText.slice(0, 1000));

  await page.screenshot({ path: 'C:/Users/haren/.gemini/antigravity/scratch/BJP_Membership_Automation/screenshots/5000600103_state.png' });

  await browser.close();
}

checkPhoneState().catch(console.error);
