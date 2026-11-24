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

async function runCompletePmFlow(phone) {
  const emailToUse = 'harender.rawat@jarvis.consulting';
  const reportsDir = 'C:/Users/haren/.gemini/antigravity/scratch/BJP_Membership_Automation/reports';
  const screenshotsDir = 'C:/Users/haren/.gemini/antigravity/scratch/BJP_Membership_Automation/screenshots';

  if (!fs.existsSync(reportsDir)) fs.mkdirSync(reportsDir, { recursive: true });
  if (!fs.existsSync(screenshotsDir)) fs.mkdirSync(screenshotsDir, { recursive: true });

  console.log(`\n======================================================`);
  console.log(`Executing End-to-End Primary Member Flow: Phone ${phone}`);
  console.log(`Fixed Email: ${emailToUse}`);
  console.log(`======================================================\n`);

  const browser = await chromium.launch({
    channel: 'chrome',
    headless: false,
    args: ['--start-maximized', '--disable-blink-features=AutomationControlled']
  });

  const page = await browser.newPage();

  try {
    // 1. Navigate & Login
    console.log('[STEP 1] Navigating to Login Page...');
    await page.goto(config.appUrl, { waitUntil: 'load', timeout: 45000 });
    await page.waitForTimeout(2000);

    const phoneInput = page.locator('input[type="tel"], input.login-mobile-input').first();
    await phoneInput.fill('');
    await phoneInput.pressSequentially(phone, { delay: 40 });

    const termCheckbox = page.locator('#termCondition, input[type="checkbox"]').first();
    if (await termCheckbox.count() > 0 && !(await termCheckbox.isChecked())) {
      await termCheckbox.check();
    }

    const sendTime = Date.now();
    await page.locator('button:has-text("Send OTP"), button.login-btn').first().click();
    console.log('[STEP 2] Send OTP clicked. Polling OTP from Metabase...');
    await page.waitForTimeout(2500);

    const otp = await otpService.fetchOtp(phone, sendTime, 12, 2000);
    console.log(`[STEP 3] Entering OTP: ${otp}`);
    const digitInputs = page.locator('.otp-input');
    for (let i = 0; i < 6; i++) {
      await digitInputs.nth(i).fill(otp[i]);
    }

    await page.locator('button:has-text("Verify OTP"), button.login-btn').first().click();
    console.log('[STEP 4] Verify OTP clicked. Waiting for redirection...');
    await page.waitForTimeout(4000);

    console.log(`Current URL after OTP verification: ${page.url()}`);

    // If already on dashboard or user-details
    if (page.url().includes('user-details')) {
      console.log('\n[STEP 5] Filling User Details Form...');

      // Salutation
      const salutationContainer = page.locator('.MuiFormControl-root:has(input[name="salutation"]) .MuiSelect-select').first();
      if (await salutationContainer.count() > 0) {
        try {
          await salutationContainer.click();
          await page.waitForTimeout(400);
          const salutationOpt = page.locator('li[role="option"]').filter({ hasText: /Mr|Shri/i }).first();
          if (await salutationOpt.count() > 0) {
            await salutationOpt.click();
            await page.waitForTimeout(400);
          } else {
            await page.keyboard.press('Escape');
          }
        } catch (e) {}
      }

      // Name
      await page.locator('input[name="name"]').fill('Rahul Sharma');

      // Gender
      await page.locator('.chip:has-text("Male")').first().click();
      await page.waitForTimeout(400);

      // Email
      await page.locator('input[name="email"]').fill(emailToUse);

      // DOB via DatePicker Dialog
      console.log('Selecting Date of Birth via Calendar Picker...');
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

      // Address & Pincode
      await page.locator('input[name="house_no"]').fill('124, Civil Lines');
      await page.locator('input[name="pin_code"]').fill('282001');

      // State: Uttar Pradesh
      const stateContainer = page.locator('.MuiFormControl-root:has(input[name="state"]) .MuiSelect-select');
      await selectMuiOption(page, stateContainer, 'Uttar Pradesh');
      await page.waitForTimeout(1500);

      // District: Agra
      const districtContainer = page.locator('.MuiFormControl-root:has(input[name="district"]) .MuiSelect-select');
      await selectMuiOption(page, districtContainer, 'Agra');
      await page.waitForTimeout(1500);

      // AC: Agra Rural - 90
      const acContainer = page.locator('.MuiFormControl-root:has(input[name="ac"]) .MuiSelect-select');
      await selectMuiOption(page, acContainer, 'Agra Rural - 90');
      await page.waitForTimeout(1000);

      // Pledge Checkbox
      const pledgeCheckbox = page.locator('input.user-checkbox, input[type="checkbox"]').last();
      if (await pledgeCheckbox.count() > 0 && !(await pledgeCheckbox.isChecked())) {
        await pledgeCheckbox.click({ force: true });
      }
      await page.waitForTimeout(800);

      // Save Form
      console.log('[STEP 6] Submitting User Details...');
      const saveBtn = page.locator('button.btn-container, button:has-text("Save")').first();
      await saveBtn.click({ force: true });
      await page.waitForTimeout(3000);
    }

    // Role Selection Popup
    console.log('\n[STEP 7] Handling Role Contribution Popup...');
    await page.screenshot({ path: path.join(screenshotsDir, '01_role_popup.png') });

    const primaryRadio = page.locator('text="Primary Member", input[value="primary_member"], label:has-text("Primary Member")').first();
    await primaryRadio.waitFor({ state: 'visible', timeout: 10000 });
    await primaryRadio.click();
    console.log('✓ Selected "Primary Member" radio option.');
    await page.waitForTimeout(1000);

    // Click Next button
    console.log('[STEP 8] Clicking "Next" button on Contribution popup...');
    const nextBtn = page.locator('button.next-button, button:has-text("Next")').first();
    await nextBtn.waitFor({ state: 'visible', timeout: 5000 });
    await nextBtn.click();
    console.log('✓ Clicked Next button.');
    await page.waitForTimeout(3000);

    // Congratulation for PM Popup
    console.log('\n[STEP 9] Handling Congratulation for Primary Member Popup...');
    await page.screenshot({ path: path.join(screenshotsDir, '02_pm_congrats_popup.png') });

    const congratsInfo = await page.evaluate(() => {
      const dialog = document.querySelector('[role="dialog"], .MuiDialog-root, .modal, .popup');
      return {
        hasDialog: !!dialog,
        text: dialog ? dialog.innerText : document.body.innerText.slice(0, 500),
        buttons: Array.from((dialog || document).querySelectorAll('button')).map(b => b.innerText.trim())
      };
    });
    console.log('Congrats PM Popup Info:', JSON.stringify(congratsInfo, null, 2));

    // Click "Okay" or "OK" button
    console.log('[STEP 10] Clicking "Okay" / "OK" button...');
    const okayBtn = page.locator('button:has-text("Okay"), button:has-text("OK"), button:has-text("Ok"), button.btn-container').first();
    await okayBtn.waitFor({ state: 'visible', timeout: 10000 });
    await okayBtn.click();
    console.log('✓ Clicked Okay button.');

    // Wait for Dashboard redirection
    console.log('\n[STEP 11] Waiting for Dashboard page redirection...');
    await page.waitForTimeout(5000);
    const dashboardUrl = page.url();
    console.log(`✓ Landed on Dashboard URL: ${dashboardUrl}`);

    await page.screenshot({ path: path.join(screenshotsDir, '03_dashboard_landing.png'), fullPage: true });

    // Detailed Dashboard Analysis
    console.log('\n[STEP 12] Analyzing Dashboard Elements, Navigation & Redirection Links...');
    const dashboardAnalysis = await page.evaluate(() => {
      // 1. All Links with their URLs
      const links = Array.from(document.querySelectorAll('a[href]')).map(a => ({
        text: (a.innerText || '').trim(),
        href: a.href,
        target: a.target || '_self',
        className: a.className
      })).filter(l => l.text.length > 0 || l.href.includes('http'));

      // 2. All Buttons & Clickable elements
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

      // 4. Cards & Membership Info
      const bodyText = document.body.innerText;

      // Extract Membership Number if present
      const membershipMatch = bodyText.match(/(?:membership\s*(?:no|number|id)?[:\s]*)(\d+)/i) || bodyText.match(/\b\d{10}\b/);

      return {
        pageTitle: document.title,
        url: window.location.href,
        membershipNumber: membershipMatch ? membershipMatch[0] : 'Not explicitly detected',
        headings,
        linksCount: links.length,
        links,
        buttonsCount: buttons.length,
        buttons: buttons.slice(0, 30),
        bodySnippet: bodyText.slice(0, 2000)
      };
    });

    console.log('Dashboard Analysis Summary:');
    console.log(`- Page Title: ${dashboardAnalysis.pageTitle}`);
    console.log(`- URL: ${dashboardAnalysis.url}`);
    console.log(`- Membership ID: ${dashboardAnalysis.membershipNumber}`);
    console.log(`- Total Links: ${dashboardAnalysis.linksCount}`);
    console.log(`- Total Buttons: ${dashboardAnalysis.buttonsCount}`);
    console.log(`- Headings:`, dashboardAnalysis.headings);

    // Save dashboard analysis to JSON file
    fs.writeFileSync(
      path.join(reportsDir, 'dashboard_analysis.json'),
      JSON.stringify(dashboardAnalysis, null, 2)
    );
    console.log(`Saved dashboard analysis to: ${path.join(reportsDir, 'dashboard_analysis.json')}`);

    return { success: true, dashboardAnalysis };

  } catch (err) {
    console.error('[ERROR during execution]:', err);
    await page.screenshot({ path: path.join(screenshotsDir, 'error_step.png') });
    return { success: false, error: err.message };
  } finally {
    console.log('\nKeeping browser visible for 15 seconds...');
    await page.waitForTimeout(15000);
    await browser.close();
  }
}

// Phone 5000600103 for clean fresh PM user
runCompletePmFlow('5000600103').catch(console.error);
