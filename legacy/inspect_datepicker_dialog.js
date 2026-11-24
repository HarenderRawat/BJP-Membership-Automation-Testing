const { chromium } = require('c:/Users/haren/.gemini/antigravity/scratch/Saral_Sampark_Automation/node_modules/playwright-core');
const config = require('./config/config');
const otpService = require('./services/metabaseOtpService');

async function inspectDatePickerDialog() {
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

  const dobInput = page.locator('input[placeholder="DD-MM-YYYY"]');
  await dobInput.click();
  await page.waitForTimeout(1000);

  const dialogInfo = await page.evaluate(() => {
    const dialog = document.querySelector('[role="dialog"], .MuiDialog-root');
    if (!dialog) return 'No dialog';
    return {
      buttons: Array.from(dialog.querySelectorAll('button')).map(b => ({
        text: b.innerText,
        className: b.className
      })),
      dialogText: dialog.innerText
    };
  });

  console.log('Dialog Info:', JSON.stringify(dialogInfo, null, 2));

  // Test selecting year 1995, then day, then OK
  console.log('Trying to click year 1995...');
  const year1995 = page.locator('.MuiPickersYear-root button, [role="dialog"] button:has-text("1995"), .MuiPickersYear-yearButton:has-text("1995")').first();
  if (await year1995.count() > 0) {
    await year1995.click();
    console.log('Clicked 1995');
    await page.waitForTimeout(500);
  }

  // Click day 15
  console.log('Trying to click day 15...');
  const day15 = page.locator('.MuiPickersDay-root:has-text("15")').first();
  if (await day15.count() > 0) {
    await day15.click();
    console.log('Clicked day 15');
    await page.waitForTimeout(500);
  }

  // Click OK button
  const okBtn = page.locator('[role="dialog"] button:has-text("OK")').first();
  if (await okBtn.count() > 0) {
    await okBtn.click();
    console.log('Clicked OK');
  }

  await page.waitForTimeout(1000);
  const finalDobVal = await dobInput.inputValue();
  console.log('Final DOB input value:', finalDobVal);

  await browser.close();
}

inspectDatePickerDialog().catch(console.error);
