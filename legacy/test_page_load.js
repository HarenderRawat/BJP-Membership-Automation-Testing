const { chromium } = require('c:/Users/haren/.gemini/antigravity/scratch/Saral_Sampark_Automation/node_modules/playwright-core');

async function testLoad() {
  console.log('Launching browser...');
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
  console.log('Navigating to https://pmdrive-stage.bjp.org/ ...');
  try {
    await page.goto('https://pmdrive-stage.bjp.org/', { waitUntil: 'load', timeout: 45000 });
    console.log('Page loaded successfully! Title:', await page.title());
    console.log('URL:', page.url());
    
    // Take a screenshot
    await page.screenshot({ path: 'C:/Users/haren/.gemini/antigravity/scratch/BJP_Membership_Automation/login_page.png' });
    console.log('Screenshot saved.');

    const inputs = await page.evaluate(() => {
      return Array.from(document.querySelectorAll('input, button')).map(el => ({
        tagName: el.tagName,
        type: el.type,
        id: el.id,
        name: el.name,
        placeholder: el.placeholder,
        className: el.className,
        text: (el.innerText || el.textContent || '').trim()
      }));
    });
    console.log('Elements on page:', JSON.stringify(inputs, null, 2));

  } catch (err) {
    console.error('Navigation error:', err.message);
  } finally {
    await page.waitForTimeout(3000);
    await browser.close();
  }
}

testLoad().catch(console.error);
