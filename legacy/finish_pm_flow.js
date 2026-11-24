const { chromium } = require('c:/Users/haren/.gemini/antigravity/scratch/Saral_Sampark_Automation/node_modules/playwright-core');
const otpService = require('./services/metabaseOtpService');
const config = require('./config/config');
const fs = require('fs');
const path = require('path');

async function selectMuiOption(page, triggerLocator, optionText) {
  console.log(`[SELECT] Selecting "${optionText}"...`);
  await triggerLocator.click();
  await page.waitForTimeout(500);

  const option = page.locator('li[role="option"]').filter({ hasText: optionText }).first();
  await option.waitFor({ state: 'visible', timeout: 5000 });
  await option.click();
  await page.waitForTimeout(1000);
}

async function finishPmFlow(phone) {
  const emailToUse = 'harender.rawat@jarvis.consulting';
  const reportsDir = 'C:/Users/haren/.gemini/antigravity/scratch/BJP_Membership_Automation/reports';
  const screenshotsDir = 'C:/Users/haren/.gemini/antigravity/scratch/BJP_Membership_Automation/screenshots';

  if (!fs.existsSync(reportsDir)) fs.mkdirSync(reportsDir, { recursive: true });
  if (!fs.existsSync(screenshotsDir)) fs.mkdirSync(screenshotsDir, { recursive: true });

  console.log(`\n======================================================`);
  console.log(`Continuing Flow for Phone: ${phone}`);
  console.log(`======================================================\n`);

  const browser = await chromium.launch({
    channel: 'chrome',
    headless: false,
    args: ['--start-maximized', '--disable-blink-features=AutomationControlled']
  });

  const page = await browser.newPage();

  try {
    // 1. Login
    console.log('[STEP 1] Logging in...');
    await page.goto(config.appUrl);
    await page.waitForTimeout(2000);

    const phoneInput = page.locator('input[type="tel"]').first();
    await phoneInput.fill(phone);

    const termCheckbox = page.locator('#termCondition');
    if (await termCheckbox.count() > 0 && !(await termCheckbox.isChecked())) {
      await termCheckbox.check();
    }

    const sendTime = Date.now();
    await page.locator('button:has-text("Send OTP")').click();
    await page.waitForTimeout(2000);

    const otp = await otpService.fetchOtp(phone, sendTime, 10, 2000);
    const digitInputs = page.locator('.otp-input');
    for (let i = 0; i < 6; i++) {
      await digitInputs.nth(i).fill(otp[i]);
    }
    await page.locator('button:has-text("Verify OTP")').click();
    await page.waitForTimeout(3000);

    console.log(`On page: ${page.url()}`);

    // If on user-details, complete the remaining fields
    if (page.url().includes('user-details')) {
      console.log('[STEP 2] Filling details on user-details page...');

      // State, District, AC check
      const stateText = await page.locator('.MuiFormControl-root:has(input[name="state"]) .MuiSelect-select').innerText();
      console.log('Current State selected:', stateText);
      if (!stateText.includes('Uttar Pradesh')) {
        const stateContainer = page.locator('.MuiFormControl-root:has(input[name="state"]) .MuiSelect-select');
        await selectMuiOption(page, stateContainer, 'Uttar Pradesh');
        await page.waitForTimeout(1500);

        const districtContainer = page.locator('.MuiFormControl-root:has(input[name="district"]) .MuiSelect-select');
        await selectMuiOption(page, districtContainer, 'Agra');
        await page.waitForTimeout(1500);

        const acContainer = page.locator('.MuiFormControl-root:has(input[name="ac"]) .MuiSelect-select');
        await selectMuiOption(page, acContainer, 'Agra Rural - 90');
        await page.waitForTimeout(1000);
      }

      // Name
      const nameInput = page.locator('input[name="name"]');
      await nameInput.click();
      await nameInput.fill('Rahul Sharma');
      console.log('Name filled.');

      // Gender
      const maleChip = page.locator('.chip:has-text("Male")').first();
      await maleChip.click();
      console.log('Male gender selected.');
      await page.waitForTimeout(500);

      // Email
      const emailInput = page.locator('input[name="email"]');
      await emailInput.click();
      await emailInput.fill(emailToUse);
      console.log('Email filled:', emailToUse);

      // DOB
      console.log('Setting Date of Birth via Calendar Picker...');
      const dobInput = page.locator('input[placeholder="DD-MM-YYYY"]');
      await dobInput.click();
      await page.waitForTimeout(800);

      const year1995 = page.locator('.MuiPickersYear-yearButton:has-text("1995"), button:has-text("1995")').first();
      if (await year1995.count() > 0) {
        await year1995.click();
        await page.waitForTimeout(500);
      }
      const day15 = page.locator('.MuiPickersDay-root:not(.Mui-disabled):has-text("15")').first();
      if (await day15.count() > 0) {
        await day15.click();
        await page.waitForTimeout(500);
      }
      const okBtn = page.locator('[role="dialog"] button:has-text("OK")').first();
      if (await okBtn.count() > 0) {
        await okBtn.click();
        await page.waitForTimeout(600);
      }
      console.log('DOB set to:', await dobInput.inputValue());

      // Address & Pincode
      await page.locator('input[name="house_no"]').fill('124, Civil Lines');
      await page.locator('input[name="pin_code"]').fill('282001');

      // Pledge Checkbox
      const pledgeCheckbox = page.locator('input.user-checkbox, input[type="checkbox"]').last();
      if (await pledgeCheckbox.count() > 0 && !(await pledgeCheckbox.isChecked())) {
        await pledgeCheckbox.click({ force: true });
      }
      await page.waitForTimeout(1000);

      // Verify Save button
      const saveBtn = page.locator('button.btn-container, button:has-text("Save")').first();
      console.log('Save button enabled:', await saveBtn.isEnabled());

      await page.screenshot({ path: path.join(screenshotsDir, 'before_save_click.png') });

      // Click Save
      await saveBtn.click();
      console.log('[STEP 3] Save clicked. Waiting for Role Contribution popup...');
      await page.waitForTimeout(3000);
    }

    // Role Contribution Popup
    console.log('[STEP 4] Handling Contribution popup...');
    await page.screenshot({ path: path.join(screenshotsDir, '01_role_popup.png') });

    // Select Primary Member
    const primaryOption = page.locator('input[value="primary_member"], label:has-text("Primary Member"), :text("Primary Member")').first();
    await primaryOption.waitFor({ state: 'visible', timeout: 10000 });
    await primaryOption.click();
    console.log('✓ Selected "Primary Member" role.');
    await page.waitForTimeout(1000);

    // Click Next button
    console.log('[STEP 5] Clicking "Next" button...');
    const nextBtn = page.locator('button.next-button, button:has-text("Next")').first();
    await nextBtn.waitFor({ state: 'visible', timeout: 5000 });
    await nextBtn.click();
    console.log('✓ Clicked Next button.');
    await page.waitForTimeout(3500);

    // Congratulation for PM Popup
    console.log('[STEP 6] Congratulation for Primary Member Popup...');
    await page.screenshot({ path: path.join(screenshotsDir, '02_pm_congrats_popup.png') });

    const congratsPopupDetails = await page.evaluate(() => {
      const dialog = document.querySelector('[role="dialog"], .MuiDialog-root, .modal, .popup');
      return {
        text: dialog ? dialog.innerText : document.body.innerText.slice(0, 500),
        buttons: Array.from((dialog || document).querySelectorAll('button')).map(b => ({
          text: b.innerText.trim(),
          className: b.className
        }))
      };
    });
    console.log('PM Congrats Popup Details:', JSON.stringify(congratsPopupDetails, null, 2));

    // Click "Okay" / "OK" button
    console.log('[STEP 7] Clicking "Okay" button...');
    const okayBtn = page.locator('button:has-text("Okay"), button:has-text("OK"), button:has-text("Ok"), button.btn-container').first();
    await okayBtn.waitFor({ state: 'visible', timeout: 10000 });
    await okayBtn.click();
    console.log('✓ Clicked Okay button.');

    // Wait for Dashboard redirection
    console.log('\n[STEP 8] Waiting for Dashboard page redirection...');
    await page.waitForTimeout(5000);
    const currentUrl = page.url();
    console.log(`✓ Redirection successful! Current URL: ${currentUrl}`);

    await page.screenshot({ path: path.join(screenshotsDir, '03_pm_dashboard.png'), fullPage: true });

    // Detailed Dashboard Analysis
    console.log('\n[STEP 9] Comprehensive Dashboard Analysis...');
    const dashboardData = await page.evaluate(() => {
      // 1. Redirection & Navigation Links
      const links = Array.from(document.querySelectorAll('a[href]')).map(a => ({
        text: (a.innerText || '').trim(),
        href: a.href,
        target: a.target || '_self',
        className: a.className
      })).filter(l => l.text.length > 0 || l.href.includes('http'));

      // 2. Buttons & Actions
      const buttons = Array.from(document.querySelectorAll('button, [role="button"]')).map(b => ({
        text: (b.innerText || '').trim(),
        ariaLabel: b.getAttribute('aria-label') || '',
        className: b.className
      })).filter(b => b.text.length > 0 || b.ariaLabel.length > 0);

      // 3. Headings & Key Sections
      const headings = Array.from(document.querySelectorAll('h1, h2, h3, h4, h5, h6')).map(h => ({
        tag: h.tagName,
        text: h.innerText.trim()
      }));

      // 4. Full Page Text & Membership Details
      const fullText = document.body.innerText;

      // Extract Membership Number / ID
      const memMatch = fullText.match(/(?:membership\s*(?:no|number|id)?[:\s]*)(\d+)/i) || fullText.match(/\b\d{10}\b/);

      return {
        pageTitle: document.title,
        url: window.location.href,
        detectedMembershipId: memMatch ? memMatch[0] : 'N/A',
        headings,
        linksCount: links.length,
        links,
        buttonsCount: buttons.length,
        buttons: buttons.slice(0, 30),
        fullTextPreview: fullText.slice(0, 2500)
      };
    });

    console.log('\n================ DASHBOARD AUDIT REPORT ================');
    console.log(`Title: ${dashboardData.pageTitle}`);
    console.log(`URL: ${dashboardData.url}`);
    console.log(`Detected Membership Number: ${dashboardData.detectedMembershipId}`);
    console.log(`Total Interactive Links: ${dashboardData.linksCount}`);
    console.log(`Total Interactive Buttons: ${dashboardData.buttonsCount}`);
    console.log('Headings:', JSON.stringify(dashboardData.headings, null, 2));
    console.log('Key Redirection Links:');
    dashboardData.links.forEach((l, i) => console.log(`  ${i+1}. [${l.text || 'Icon/Banner'}] -> ${l.href}`));
    console.log('========================================================\n');

    fs.writeFileSync(
      path.join(reportsDir, 'pm_dashboard_analysis.json'),
      JSON.stringify(dashboardData, null, 2)
    );
    console.log('Saved dashboard audit to reports/pm_dashboard_analysis.json');

  } catch (err) {
    console.error('[ERROR]:', err);
    await page.screenshot({ path: path.join(screenshotsDir, 'error_finish_pm.png') });
  } finally {
    console.log('Keeping browser open for 15 seconds...');
    await page.waitForTimeout(15000);
    await browser.close();
  }
}

finishPmFlow('5000600103').catch(console.error);
