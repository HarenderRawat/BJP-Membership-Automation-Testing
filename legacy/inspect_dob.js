const { chromium } = require('c:/Users/haren/.gemini/antigravity/scratch/Saral_Sampark_Automation/node_modules/playwright-core');
const config = require('./config/config');

async function inspectFormValidation() {
  const browser = await chromium.launch({
    channel: 'chrome',
    headless: false,
    args: ['--start-maximized', '--disable-blink-features=AutomationControlled']
  });

  const page = await browser.newPage();
  await page.goto(config.appUrl + 'user-details');
  await page.waitForTimeout(2000);

  if (page.url().includes('login')) {
    const otpService = require('./services/metabaseOtpService');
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
  }

  // Let's inspect the Date of Birth component specifically!
  const dobAnalysis = await page.evaluate(() => {
    const dobLabel = Array.from(document.querySelectorAll('*')).find(el => el.innerText?.includes('Date of Birth'));
    const dobContainer = dobLabel ? dobLabel.closest('.col-lg-4, .col-12, div') : null;
    return {
      containerHtml: dobContainer ? dobContainer.outerHTML : 'Not found',
      inputs: Array.from(document.querySelectorAll('input')).map(i => ({
        name: i.name,
        placeholder: i.placeholder,
        value: i.value,
        readOnly: i.readOnly,
        disabled: i.disabled
      }))
    };
  });

  console.log('DOB Component Analysis:');
  console.log(JSON.stringify(dobAnalysis, null, 2));

  // Let's test opening the Datepicker calendar
  console.log('Testing calendar icon click...');
  const calendarIcon = page.locator('button:has(svg[data-testid="CalendarIcon"]), [data-testid="CalendarIcon"]').first();
  console.log('Calendar icon count:', await calendarIcon.count());
  if (await calendarIcon.count() > 0) {
    await calendarIcon.click();
    await page.waitForTimeout(1000);
    const pickerOpen = await page.evaluate(() => {
      const picker = document.querySelector('.MuiPickersPopper-root, .MuiCalendarPicker-root, .MuiDateCalendar-root, [role="dialog"]');
      return {
        isOpen: !!picker,
        html: picker ? picker.outerHTML.slice(0, 500) : 'none'
      };
    });
    console.log('Picker open:', pickerOpen);
  }

  await browser.close();
}

inspectFormValidation().catch(console.error);
