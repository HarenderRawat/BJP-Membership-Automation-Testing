const { chromium } = require('c:/Users/haren/.gemini/antigravity/scratch/Saral_Sampark_Automation/node_modules/playwright-core');

async function inspectPage() {
  const browser = await chromium.launch({ 
    channel: 'chrome', 
    headless: true,
    args: ['--disable-http2', '--no-sandbox', '--disable-setuid-sandbox']
  });
  const page = await browser.newPage({ ignoreHTTPSErrors: true });
  console.log('Navigating to https://pmdrive-stage.bjp.org/ ...');
  await page.goto('https://pmdrive-stage.bjp.org/', { waitUntil: 'domcontentloaded', timeout: 30000 });
  await page.waitForTimeout(3000);
  
  console.log('Title:', await page.title());
  console.log('Current URL:', page.url());

  const inputs = await page.evaluate(() => {
    return Array.from(document.querySelectorAll('input, button, select, textarea')).map(el => ({
      tagName: el.tagName,
      type: el.type,
      id: el.id,
      name: el.name,
      placeholder: el.placeholder,
      className: el.className,
      text: el.innerText || el.textContent
    }));
  });

  console.log('Interactive elements:');
  console.log(JSON.stringify(inputs, null, 2));

  await browser.close();
}

inspectPage().catch(console.error);
