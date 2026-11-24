const { chromium } = require('c:/Users/haren/.gemini/antigravity/scratch/Saral_Sampark_Automation/node_modules/playwright-core');
const config = require('./config/config');
const otpService = require('./services/metabaseOtpService');

async function selectMui(page, triggerLocator, text) {
  await triggerLocator.click();
  await page.waitForTimeout(500);
  const opt = page.locator('li[role="option"]').filter({ hasText: text }).first();
  await opt.waitFor({ state: 'visible', timeout: 5000 });
  await opt.click();
  await page.waitForTimeout(1000);
}

async function inspectDropdowns() {
  const browser = await chromium.launch({
    channel: 'chrome',
    headless: false,
    args: ['--start-maximized', '--disable-blink-features=AutomationControlled']
  });

  const page = await browser.newPage();
  await page.goto(config.appUrl);
  await page.waitForTimeout(1000);

  const phoneInput = page.locator('input[type="tel"]').first();
  await phoneInput.fill('5000600102');
  const termCheckbox = page.locator('#termCondition');
  if (await termCheckbox.count() > 0 && !(await termCheckbox.isChecked())) await termCheckbox.check();
  const sendTime = Date.now();
  await page.locator('button:has-text("Send OTP")').click();
  await page.waitForTimeout(2000);
  const otp = await otpService.fetchOtp('5000600102', sendTime, 10, 2000);
  const digitInputs = page.locator('.otp-input');
  for (let i = 0; i < 6; i++) await digitInputs.nth(i).fill(otp[i]);
  await page.locator('button:has-text("Verify OTP")').click();
  await page.waitForTimeout(3000);

  // Select State: Uttar Pradesh
  console.log('Selecting State...');
  const stateContainer = page.locator('.MuiFormControl-root:has(input[name="state"]) .MuiSelect-select');
  await selectMui(page, stateContainer, 'Uttar Pradesh');

  // Select District: Agra
  console.log('Selecting District...');
  const districtContainer = page.locator('.MuiFormControl-root:has(input[name="district"]) .MuiSelect-select');
  await selectMui(page, districtContainer, 'Agra');

  // Open AC dropdown and list all options
  console.log('Opening AC dropdown...');
  const acContainer = page.locator('.MuiFormControl-root:has(input[name="ac"]) .MuiSelect-select');
  await acContainer.click();
  await page.waitForTimeout(600);

  const acOptions = await page.evaluate(() => {
    return Array.from(document.querySelectorAll('li[role="option"]')).map(li => li.innerText.trim());
  });
  console.log('Available AC options in Agra:', acOptions);

  await browser.close();
}

inspectDropdowns().catch(console.error);
