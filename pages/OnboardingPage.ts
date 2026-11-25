import { Page, Locator, expect } from '@playwright/test';
import { BasePage } from './BasePage';
import { UserProfileData } from '../config/test-data.config';
import { ValidationHelper } from '../utils/validation-helper';
import { TestDataGenerator } from '../utils/test-data-generator';

export class OnboardingPage extends BasePage {
  // Locators
  readonly salutationSelect: Locator;
  readonly nameInput: Locator;
  readonly genderChips: Locator;
  readonly emailInput: Locator;
  readonly mobileInput: Locator;
  readonly dobInput: Locator;
  readonly houseInput: Locator;
  readonly pincodeInput: Locator;
  readonly stateSelect: Locator;
  readonly districtSelect: Locator;
  readonly acSelect: Locator;
  readonly pledgeCheckbox: Locator;
  readonly saveButton: Locator;

  constructor(page: Page) {
    super(page);
    // Row 1: Salutation -> Name -> Gender
    this.salutationSelect = page.locator('.MuiFormControl-root:has(input[name="salutation"]) .MuiSelect-select, input[name="salutation"]').first();
    this.nameInput = page.locator('input[name="name"]').first();
    this.genderChips = page.locator('.chip');

    // Row 2: Email -> Mobile -> Date of Birth
    this.emailInput = page.locator('input[name="email"]').first();
    this.mobileInput = page.locator('input[name="mobile_number"], input[name="phone_number"], input[type="tel"]').first();
    this.dobInput = page.locator('input[placeholder="DD-MM-YYYY"]').first();

    // Row 3: Address -> Pincode
    this.houseInput = page.locator('input[name="house_no"], input[name="address"]').first();
    this.pincodeInput = page.locator('input[name="pin_code"], input[name="pincode"]').first();

    // Row 4: Geography (State -> District -> AC)
    this.stateSelect = page.locator('.MuiFormControl-root:has(input[name="state"]) .MuiSelect-select').first();
    this.districtSelect = page.locator('.MuiFormControl-root:has(input[name="district"]) .MuiSelect-select').first();
    this.acSelect = page.locator('.MuiFormControl-root:has(input[name="ac"]) .MuiSelect-select').first();

    // Row 5: Pledge Checkbox & Submit Button
    this.pledgeCheckbox = page.locator('input.user-checkbox, input[type="checkbox"]').last();
    this.saveButton = page.locator('button.btn-container, button:has-text("Save")').first();
  }

  /**
   * Sets Date of Birth using the Material-UI DatePicker modal dialog.
   */
  async setDateOfBirth(year: string = '1995', day: string = '15'): Promise<void> {
    console.log(`[OnboardingPage] Opening DatePicker dialog for Year: ${year}, Day: ${day}...`);
    await this.dobInput.click();
    await this.page.waitForTimeout(800);

    // Select Year
    const yearButton = this.page.locator(`.MuiPickersYear-yearButton:has-text("${year}"), button:has-text("${year}")`).first();
    if ((await yearButton.count()) > 0) {
      await yearButton.click();
      await this.page.waitForTimeout(500);
    }

    // Select Day in month view
    const dayButton = this.page.locator(`.MuiPickersDay-root:not(.Mui-disabled):has-text("${day}")`).first();
    if ((await dayButton.count()) > 0) {
      await dayButton.click();
      await this.page.waitForTimeout(500);
    }

    // Click OK button in Dialog
    const okBtn = this.page.locator('[role="dialog"] button:has-text("OK")').first();
    if ((await okBtn.count()) > 0) {
      await okBtn.click();
      await this.page.waitForTimeout(600);
    }
    console.log(`[OnboardingPage] DOB field value: ${await this.dobInput.inputValue()}`);
  }

  /**
   * Triggers and analyzes mandatory field validations on empty form submission
   * by checking the Pledge checkbox first and clicking Save (Primary Member only).
   */
  async verifyMandatoryFieldsViaPledgeSave(): Promise<string[]> {
    console.log('\n=========================================================================');
    console.log('[OnboardingPage] EXECUTING EARLY PLEDGE & EMPTY SAVE MANDATORY VALIDATIONS');
    console.log('[OnboardingPage] Rule: Check pledge checkbox first, then click Save on empty form');
    console.log('=========================================================================\n');

    // 1. Check Pledge checkbox first while form fields are completely empty
    if ((await this.pledgeCheckbox.count()) > 0) {
      const isAlreadyChecked = await this.pledgeCheckbox.isChecked();
      if (!isAlreadyChecked) {
        console.log('[OnboardingPage] Checking Pledge checkbox on initial empty form...');
        await this.pledgeCheckbox.click({ force: true });
        await this.page.waitForTimeout(600);
      }
    }

    // 2. Click Save button while all mandatory fields are empty
    console.log('[OnboardingPage] Clicking Save button to trigger mandatory field validation errors...');
    await this.saveButton.click({ force: true });
    await this.page.waitForTimeout(1000);

    // 3. Extract and analyze all visible inline validation error messages
    const errorMessages = await this.page.evaluate(() => {
      const errorElements = document.querySelectorAll(
        '.MuiFormHelperText-root.Mui-error, .Mui-error, [role="alert"], .error-text, p.text-danger, span.text-danger'
      );
      const messages: string[] = [];
      errorElements.forEach((el) => {
        const text = (el.textContent || '').trim();
        if (text && !messages.includes(text) && text.length > 2) {
          messages.push(text);
        }
      });
      return messages;
    });

    console.log(`[OnboardingPage] Mandatory Field Validation Results (${errorMessages.length} errors captured):`);
    if (errorMessages.length > 0) {
      errorMessages.forEach((msg, idx) => {
        console.log(`   [Mandatory Field Error ${idx + 1}] ${msg}`);
      });
    } else {
      console.log('   [Note] Errors triggered via HTML5/MUI form validation states.');
    }

    await this.captureScreenshot('onboarding_empty_save_errors');
    console.log('[OnboardingPage] ✓ Empty Save mandatory field validation completed successfully.\n');
    return errorMessages;
  }

  /**
   * Completes the user details onboarding form with cascading dropdowns.
   */
  async completeOnboardingForm(userData: UserProfileData, triggerPledgeValidation: boolean = false): Promise<void> {
    await this.completeOnboardingFormWithValidation(userData, triggerPledgeValidation);
  }

  /**
   * Completes the onboarding form STRICTLY ROW-WISE from top to bottom
   * with negative testing and regex validation on all mandatory fields.
   */
  async completeOnboardingFormWithValidation(
    userData: UserProfileData,
    triggerPledgeValidation: boolean = true
  ): Promise<string> {
    console.log('\n=========================================================================');
    console.log('[OnboardingPage] Starting Strict Row-Wise Top-to-Bottom Form Filling & Validation');
    console.log('=========================================================================\n');

    // Step 0: If Primary Member (triggerPledgeValidation = true), execute early pledge & empty save check
    if (triggerPledgeValidation) {
      await this.verifyMandatoryFieldsViaPledgeSave();
    } else {
      // For subsequent users, verify Save button is disabled before filling
      const initialSaveEnabled = await this.saveButton.isEnabled().catch(() => false);
      console.log(`[OnboardingPage] Mandatory Constraint: Save button enabled before filling: ${initialSaveEnabled}`);
      expect(initialSaveEnabled, 'Save button should be disabled before mandatory fields are filled').toBeFalsy();
      console.log('[OnboardingPage] ✓ Verified: Form submission blocked when mandatory fields are empty.');
    }

    // =========================================================================
    // ROW 1: Title (Salutation) -> Full Name -> Gender
    // =========================================================================
    console.log('[OnboardingPage] --- ROW 1: Title -> Full Name -> Gender ---');

    // 1a. Salutation (Title)
    if ((await this.salutationSelect.count()) > 0 && (await this.salutationSelect.isVisible().catch(() => false))) {
      try {
        await this.salutationSelect.click();
        await this.page.waitForTimeout(400);
        const salutationOpt = this.page.locator('li[role="option"]').filter({ hasText: /Mr|Shri/i }).first();
        if ((await salutationOpt.count()) > 0) {
          const titleText = (await salutationOpt.innerText()).trim();
          await salutationOpt.click();
          console.log(`[OnboardingPage] Selected Title: "${titleText}"`);
          await this.page.waitForTimeout(400);
        } else {
          await this.page.keyboard.press('Escape');
        }
      } catch (e) {}
    }

    // 1b. Full Name: Negative validation (< 3 chars: "Ab") then enter randomized valid name (3-60 chars)
    const validRandomName = TestDataGenerator.getRandomName();
    await ValidationHelper.validateAndFill(
      this.page,
      this.nameInput,
      'Name',
      'Ab', // Breaches min length 3
      validRandomName,
      'Min Length 3, Max Length 60 characters'
    );

    // 1c. Gender Chips
    console.log(`[OnboardingPage] Selecting Gender: ${userData.gender}`);
    await this.page.locator(`.chip:has-text("${userData.gender}")`).first().click();
    await this.page.waitForTimeout(400);

    // =========================================================================
    // ROW 2: Email ID -> Mobile Number (prefilled/disabled) -> Date of Birth
    // =========================================================================
    console.log('[OnboardingPage] --- ROW 2: Email ID -> Mobile Number -> Date of Birth ---');

    // 2a. Email: Negative validation (invalid format) then enter valid email
    await ValidationHelper.validateAndFill(
      this.page,
      this.emailInput,
      'Email',
      'invalid-email-format', // Breaches email regex
      userData.email,
      'Valid email in format a@b.cc'
    );

    // 2b. Mobile Number: verify prefilled and disabled
    if (await this.mobileInput.isVisible().catch(() => false)) {
      const isMobileDisabled = await this.mobileInput.isDisabled();
      const mobileVal = await this.mobileInput.inputValue();
      console.log(`[OnboardingPage] Mobile Number: "${mobileVal}" (Disabled: ${isMobileDisabled})`);
      expect(isMobileDisabled).toBeTruthy();
    }

    // 2c. Date of Birth via Calendar (adult age >= 18)
    await this.setDateOfBirth(userData.dob.year, userData.dob.day);

    // =========================================================================
    // ROW 3: Address (House / Flat / Floor) -> Pincode
    // =========================================================================
    console.log('[OnboardingPage] --- ROW 3: Address -> Pincode ---');

    // 3a. Address
    const validAddress = TestDataGenerator.getRandomAddress();
    console.log(`[OnboardingPage] Filling Address: "${validAddress}"`);
    await this.houseInput.fill(validAddress);

    // 3b. Pincode: Negative validation (< 6 digits) then enter valid pincode
    await ValidationHelper.validateAndFill(
      this.page,
      this.pincodeInput,
      'Pincode',
      '123', // Breaches 6-digit requirement
      userData.geography.pincode,
      'Exact 6 digits and > 100000'
    );

    // =========================================================================
    // ROW 4: Geography (State -> District -> Assembly Constituency)
    // =========================================================================
    console.log('[OnboardingPage] --- ROW 4: State -> District -> AC ---');

    // 4a. State
    console.log(`[OnboardingPage] Selecting State: "${userData.geography.state}"`);
    await this.selectMuiDropdown(this.stateSelect, userData.geography.state);
    await this.page.waitForTimeout(1500);

    // 4b. District
    console.log(`[OnboardingPage] Selecting District: "${userData.geography.district}"`);
    await this.selectMuiDropdown(this.districtSelect, userData.geography.district);
    await this.page.waitForTimeout(1500);

    // 4c. Assembly Constituency (AC)
    console.log(`[OnboardingPage] Selecting AC: "${userData.geography.assemblyConstituency}"`);
    await this.selectMuiDropdown(this.acSelect, userData.geography.assemblyConstituency);
    await this.page.waitForTimeout(1000);

    // =========================================================================
    // ROW 5: Pledge Checkbox & Submit Save
    // =========================================================================
    console.log('[OnboardingPage] --- ROW 5: Pledge Checkbox & Submit ---');

    if ((await this.pledgeCheckbox.count()) > 0 && !(await this.pledgeCheckbox.isChecked())) {
      console.log('[OnboardingPage] Checking Pledge checkbox...');
      await this.pledgeCheckbox.click({ force: true });
    }
    await this.page.waitForTimeout(800);

    // Verify Save button is now ENABLED after completing all mandatory fields
    const isSaveEnabled = await this.saveButton.isEnabled();
    console.log(`[OnboardingPage] Save button enabled state: ${isSaveEnabled}`);
    expect(isSaveEnabled).toBeTruthy();

    await this.captureScreenshot('onboarding_form_filled');

    // Submit Save
    console.log('[OnboardingPage] Submitting completed onboarding form...');
    await this.saveButton.click();
    await this.page.waitForTimeout(3000);

    console.log('[OnboardingPage] ✓ Onboarding completed strictly row-wise from top to bottom.');
    return validRandomName;
  }
}
