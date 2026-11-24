const { chromium } = require('c:/Users/haren/.gemini/antigravity/scratch/Saral_Sampark_Automation/node_modules/playwright-core');
const config = require('./config/config');

async function inspectGenderDom() {
  const browser = await chromium.launch({
    channel: 'chrome',
    headless: false,
    args: ['--start-maximized', '--disable-blink-features=AutomationControlled']
  });

  const page = await browser.newPage();
  // Let's use the phone 5000600102 which is already logged in on user-details or navigate
  await page.goto(config.appUrl + 'user-details');
  await page.waitForTimeout(3000);

  // If redirected to login, log in again with 5000600102
  if (page.url().includes('login')) {
    console.log('Redirected to login. Logging in with 5000600102...');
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

  console.log('On page:', page.url());

  const genderHtml = await page.evaluate(() => {
    // Find any element containing text 'Gender'
    const walker = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
    let node;
    let genderContainer = null;
    while (node = walker.nextNode()) {
      if (node.nodeValue.includes('Gender')) {
        genderContainer = node.parentElement.closest('div');
        break;
      }
    }
    return {
      outerHTML: genderContainer ? genderContainer.parentElement?.outerHTML : 'Not found',
      allElementsWithMale: Array.from(document.querySelectorAll('*')).filter(el => (el.innerText || '').trim() === 'Male').map(el => ({
        tagName: el.tagName,
        className: el.className,
        outerHTML: el.outerHTML
      }))
    };
  });

  console.log('Gender HTML analysis:');
  console.log(JSON.stringify(genderHtml, null, 2));

  await browser.close();
}

inspectGenderDom().catch(console.error);
