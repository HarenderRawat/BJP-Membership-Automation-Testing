const { chromium } = require('c:/Users/haren/.gemini/antigravity/scratch/Saral_Sampark_Automation/node_modules/playwright-core');
const config = require('./config/config');
const otpService = require('./services/metabaseOtpService');

async function testDobClick() {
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

  console.log('Clicking DOB input...');
  const dobInput = page.locator('input[placeholder="DD-MM-YYYY"]');
  await dobInput.click();
  await page.waitForTimeout(1500);

  await page.screenshot({ path: 'C:/Users/haren/.gemini/antigravity/scratch/BJP_Membership_Automation/dob_clicked.png' });

  const postClickElements = await page.evaluate(() => {
    // Check for any new elements, dialogs, calendars, or popovers
    return Array.from(document.querySelectorAll('.MuiPickersPopper-root, .MuiCalendarPicker-root, .MuiDialog-root, [role="dialog"], .react-datepicker, .flatpickr-calendar, div[class*="calendar"], div[class*="picker"]')).map(el => ({
      className: el.className,
      text: el.innerText.slice(0, 300)
    }));
  });

  console.log('Elements appeared after clicking DOB:', JSON.stringify(postClickElements, null, 2));

  // Let's also check what disables the Save button in the form
  const formState = await page.evaluate(() => {
    const saveBtn = document.querySelector('button.btn-container, button[type="submit"]');
    return {
      saveButtonDisabled: saveBtn ? saveBtn.disabled : null,
      saveButtonHtml: saveBtn ? saveBtn.outerHTML : null
    };
  });
  console.log('Form State:', formState);

  await browser.close();
}

testDobClick().catch(console.error);
