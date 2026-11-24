const { chromium } = require('c:/Users/haren/.gemini/antigravity/scratch/Saral_Sampark_Automation/node_modules/playwright-core');
const otpService = require('./services/metabaseOtpService');
const config = require('./config/config');

async function selectMuiOption(page, triggerLocator, optionText) {
  console.log(`[SELECT] Selecting "${optionText}"...`);
  await triggerLocator.click();
  await page.waitForTimeout(500);

  const option = page.locator('li[role="option"]').filter({ hasText: optionText }).first();
  await option.waitFor({ state: 'visible', timeout: 5000 });
  await option.click();
  await page.waitForTimeout(1000);
}

async function runMembershipFlow(phoneToUse) {
  const phone = phoneToUse || '5000600102';
  const emailToUse = 'harender.rawat@jarvis.consulting';

  console.log(`\n========================================`);
  console.log(`Starting Flow for Phone: ${phone}`);
  console.log(`Fixed Email: ${emailToUse}`);
  console.log(`Target: UP -> Agra -> Agra Rural - 90`);
  console.log(`========================================\n`);

  const browser = await chromium.launch({
    channel: 'chrome',
    headless: false,
    args: ['--start-maximized', '--disable-blink-features=AutomationControlled']
  });

  const page = await browser.newPage();

  try {
    // 1. Navigate & Login
    console.log('[STEP 1] Navigating to Login...');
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
    console.log('[STEP 2] Send OTP clicked. Waiting for OTP from Metabase...');
    await page.waitForTimeout(2500);

    const otp = await otpService.fetchOtp(phone, sendTime, 12, 2000);
    console.log(`[STEP 3] Entering OTP: ${otp}`);
    const digitInputs = page.locator('.otp-input');
    for (let i = 0; i < 6; i++) {
      await digitInputs.nth(i).fill(otp[i]);
    }

    await page.locator('button:has-text("Verify OTP"), button.login-btn').first().click();
    console.log('[STEP 4] Verify OTP clicked. Waiting for User Details page...');
    await page.waitForURL('**/user-details**', { timeout: 15000 }).catch(() => {});
    await page.waitForTimeout(3000);

    console.log(`Current page URL: ${page.url()}`);

    // 2. Fill User Details Form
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
          await page.waitForTimeout(500);
        } else {
          await page.keyboard.press('Escape');
        }
      } catch (e) {
        console.log('Salutation select note:', e.message);
      }
    }

    // Name
    console.log('Filling Name: Rahul Sharma');
    const nameInput = page.locator('input[name="name"]');
    await nameInput.fill('Rahul Sharma');

    // Gender - Chip component: <div class="chip ">Male</div>
    console.log('Selecting Gender: Male (via .chip)');
    const maleChip = page.locator('.chip:has-text("Male")').first();
    await maleChip.click();
    await page.waitForTimeout(500);

    // Email (Fixed to harender.rawat@jarvis.consulting)
    console.log(`Filling Email: ${emailToUse}`);
    const emailInput = page.locator('input[name="email"]');
    await emailInput.fill(emailToUse);

    // Date of Birth: Click input to open MUI DatePickerDialog
    console.log('Setting Date of Birth via Calendar Picker (1995-11-15)...');
    const dobInput = page.locator('input[placeholder="DD-MM-YYYY"]');
    await dobInput.click();
    await page.waitForTimeout(800);

    // Click Year 1995 in year picker
    const year1995 = page.locator('.MuiPickersYear-yearButton:has-text("1995"), button:has-text("1995")').first();
    if (await year1995.count() > 0) {
      await year1995.click();
      console.log('Clicked Year 1995');
      await page.waitForTimeout(600);
    }

    // Click Day 15 in month view
    const day15 = page.locator('.MuiPickersDay-root:not(.Mui-disabled):has-text("15")').first();
    if (await day15.count() > 0) {
      await day15.click();
      console.log('Clicked Day 15');
      await page.waitForTimeout(500);
    }

    // Click OK in DatePicker Dialog
    const okBtn = page.locator('[role="dialog"] button:has-text("OK")').first();
    if (await okBtn.count() > 0) {
      await okBtn.click();
      console.log('Clicked OK in DatePicker');
      await page.waitForTimeout(800);
    }

    console.log('Current DOB field value:', await dobInput.inputValue());

    // Address / House No
    console.log('Filling Address: 124, Civil Lines');
    const houseInput = page.locator('input[name="house_no"]');
    await houseInput.fill('124, Civil Lines');

    // Pincode
    console.log('Filling Pincode: 282001');
    const pincodeInput = page.locator('input[name="pin_code"]');
    await pincodeInput.fill('282001');

    // State: Uttar Pradesh
    console.log('Selecting State: Uttar Pradesh');
    const stateContainer = page.locator('.MuiFormControl-root:has(input[name="state"]) .MuiSelect-select');
    await selectMuiOption(page, stateContainer, 'Uttar Pradesh');
    await page.waitForTimeout(1500);

    // District: Agra
    console.log('Selecting District: Agra');
    const districtContainer = page.locator('.MuiFormControl-root:has(input[name="district"]) .MuiSelect-select');
    await selectMuiOption(page, districtContainer, 'Agra');
    await page.waitForTimeout(1500);

    // Assembly Constituency: Agra Rural - 90
    console.log('Selecting AC: Agra Rural - 90');
    const acContainer = page.locator('.MuiFormControl-root:has(input[name="ac"]) .MuiSelect-select');
    await selectMuiOption(page, acContainer, 'Agra Rural - 90');
    await page.waitForTimeout(1000);

    // Pledge Checkbox
    console.log('Checking Pledge checkbox...');
    const pledgeCheckbox = page.locator('input.user-checkbox, input[type="checkbox"]').last();
    if (await pledgeCheckbox.count() > 0 && !(await pledgeCheckbox.isChecked())) {
      await pledgeCheckbox.click({ force: true });
    }
    await page.waitForTimeout(1000);

    // Check Save button status
    const saveBtn = page.locator('button.btn-container, button:has-text("Save")').first();
    const isSaveEnabled = await saveBtn.isEnabled();
    console.log(`Save button enabled status: ${isSaveEnabled}`);

    await page.screenshot({ path: 'C:/Users/haren/.gemini/antigravity/scratch/BJP_Membership_Automation/before_save.png' });

    if (!isSaveEnabled) {
      console.log('Warning: Save button is currently disabled. Inspecting validation errors...');
      const errors = await page.evaluate(() => {
        return Array.from(document.querySelectorAll('.Mui-error, [aria-invalid="true"], .error-text, p.MuiFormHelperText-root')).map(el => el.innerText);
      });
      console.log('Form validation errors detected:', errors);
    }

    // Submit Save
    console.log('[STEP 6] Clicking Save button...');
    await saveBtn.click({ force: true });

    // Wait for Role Popup
    console.log('[STEP 7] Waiting for Role Selection popup...');
    await page.waitForTimeout(3000);
    await page.screenshot({ path: 'C:/Users/haren/.gemini/antigravity/scratch/BJP_Membership_Automation/popup_appeared.png' });

    // Inspect Popup Dialog
    const dialogInfo = await page.evaluate(() => {
      const dialog = document.querySelector('[role="dialog"], .MuiDialog-root, .modal, .popup');
      if (!dialog) return { found: false, bodySnippet: document.body.innerText.slice(0, 600) };
      return {
        found: true,
        dialogText: dialog.innerText,
        options: Array.from(dialog.querySelectorAll('button, [role="button"], div.chip, .card, input')).map(b => ({
          tag: b.tagName,
          className: b.className,
          text: (b.innerText || b.value || '').trim()
        }))
      };
    });

    console.log('Dialog Elements:', JSON.stringify(dialogInfo, null, 2));

    // Select Role: Primary Member
    console.log('[STEP 8] Selecting Role: "Primary Member"...');
    const primaryOption = page.locator('[role="dialog"] :text("Primary Member"), :text("Primary Member")').first();
    await primaryOption.waitFor({ state: 'visible', timeout: 10000 });
    await primaryOption.click();
    console.log('✓ Successfully clicked "Primary Member" role!');

    await page.waitForTimeout(3000);
    await page.screenshot({ path: 'C:/Users/haren/.gemini/antigravity/scratch/BJP_Membership_Automation/after_role_selected.png' });

    console.log(`Current URL after role selection: ${page.url()}`);
    console.log('\n======================================================');
    console.log('✓ SUCCESS: Form submitted & Primary Member role selected!');
    console.log('======================================================\n');

  } catch (err) {
    console.error('[ERROR during run]:', err);
    await page.screenshot({ path: 'C:/Users/haren/.gemini/antigravity/scratch/BJP_Membership_Automation/error_step.png' });
  } finally {
    console.log('Keeping browser open for 10 seconds...');
    await page.waitForTimeout(10000);
    await browser.close();
  }
}

runMembershipFlow('5000600102').catch(console.error);
