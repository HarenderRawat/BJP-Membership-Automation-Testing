const { chromium } = require('playwright');
const path = require('path');

(async () => {
  const browser = await chromium.launch({
    channel: 'chrome',
    headless: true,
    args: ['--disable-http2', '--ignore-certificate-errors', '--no-sandbox']
  });
  const context = await browser.newContext({ ignoreHTTPSErrors: true });
  const page = await context.newPage();
  try {
    console.log('Navigating to make-donation...');
    const res = await page.goto('https://pmdrive-stage.bjp.org/en/home/make-donation', {
      waitUntil: 'domcontentloaded',
      timeout: 30000
    });
    console.log('HTTP Status:', res ? res.status() : 'null');
    console.log('Final URL:', page.url());
    await page.waitForTimeout(5000);

    const bodyText = await page.innerText('body');
    console.log('\n--- BODY TEXT ---');
    console.log(bodyText.substring(0, 1000));

    const elements = await page.evaluate(() => {
      const els = document.querySelectorAll('input, button, select, [role="radio"], [role="button"], label, h1, h2, h3, h4, p');
      return Array.from(els).map(el => ({
        tag: el.tagName,
        type: el.type || '',
        name: el.name || '',
        placeholder: el.placeholder || '',
        value: el.value || '',
        text: (el.innerText || '').trim().replace(/\n+/g, ' ')
      })).filter(x => x.text || x.placeholder || x.name);
    });

    console.log('\n--- ELEMENTS FOUND ---', elements.length);
    console.log(JSON.stringify(elements.slice(0, 50), null, 2));

    const shotPath = path.resolve(__dirname, '../scratch_donation_page.png');
    await page.screenshot({ path: shotPath, fullPage: true });
    console.log('\nScreenshot saved to:', shotPath);
  } catch (err) {
    console.error('Error during inspection:', err);
  } finally {
    await browser.close();
  }
})();
