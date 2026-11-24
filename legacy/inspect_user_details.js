const { chromium } = require('c:/Users/haren/.gemini/antigravity/scratch/Saral_Sampark_Automation/node_modules/playwright-core');
const otpService = require('./services/metabaseOtpService');
const config = require('./config/config');

async function inspectUserDetails() {
  const phone = '5000600101';
  const browser = await chromium.launch({
    channel: 'chrome',
    headless: false,
    args: ['--start-maximized', '--disable-blink-features=AutomationControlled']
  });

  const page = await browser.newPage();
  await page.goto(config.appUrl, { waitUntil: 'load' });
  await page.waitForTimeout(2000);

  const phoneInput = page.locator('input[type="tel"], input.login-mobile-input').first();
  await phoneInput.fill(phone);

  const termCheckbox = page.locator('#termCondition, input[type="checkbox"]').first();
  if (await termCheckbox.count() > 0 && !(await termCheckbox.isChecked())) {
    await termCheckbox.check();
  }

  const sendTime = Date.now();
  await page.locator('button:has-text("Send OTP"), button.login-btn').first().click();
  await page.waitForTimeout(2500);

  const otp = await otpService.fetchOtp(phone, sendTime, 10, 2000);
  const digitInputs = page.locator('.otp-input');
  for (let i = 0; i < 6; i++) {
    await digitInputs.nth(i).fill(otp[i]);
  }

  await page.locator('button:has-text("Verify OTP"), button.login-btn').first().click();
  await page.waitForTimeout(4000);

  console.log('Current URL:', page.url());

  const details = await page.evaluate(() => {
    const fields = Array.from(document.querySelectorAll('input, select, textarea, .MuiSelect-select, button')).map(el => {
      let label = '';
      if (el.id) {
        const lbl = document.querySelector(`label[for="${el.id}"]`);
        if (lbl) label = lbl.innerText;
      }
      if (!label && el.closest('.MuiFormControl-root, .form-group, div')) {
        const lbl = el.closest('.MuiFormControl-root, .form-group, div').querySelector('label');
        if (lbl) label = lbl.innerText;
      }
      return {
        tag: el.tagName,
        type: el.type || '',
        name: el.name || '',
        id: el.id || '',
        placeholder: el.placeholder || '',
        label: label.trim(),
        text: (el.innerText || el.textContent || '').trim().slice(0, 50),
        className: el.className
      };
    });
    return {
      title: document.title,
      textBody: document.body.innerText.slice(0, 1000),
      fields
    };
  });

  console.log('Page Title:', details.title);
  console.log('Body snippet:\n', details.textBody);
  console.log('Fields count:', details.fields.length);
  console.log('Fields:\n', JSON.stringify(details.fields.filter(f => f.tag !== 'BUTTON' || f.text.length < 30), null, 2));

  await browser.close();
}

inspectUserDetails().catch(console.error);
