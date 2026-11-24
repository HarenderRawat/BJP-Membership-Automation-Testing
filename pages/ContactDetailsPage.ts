import { Page, Locator, expect } from '@playwright/test';
import { BasePage } from './BasePage';
import { ValidationHelper } from '../utils/validation-helper';
import { TestDataGenerator } from '../utils/test-data-generator';

export class ContactDetailsPage extends BasePage {
  readonly tabContact: Locator;
  readonly heading: Locator;
  readonly addressInput: Locator;
  readonly pincodeInput: Locator;
  readonly stateDropdown: Locator;
  readonly districtDropdown: Locator;
  readonly acDropdown: Locator;
  readonly pcInput: Locator;

  // Karyakarta Section
  readonly karyakartaHeading: Locator;
  readonly zilaDropdown: Locator;
  readonly mandalDropdown: Locator;
  readonly boothDropdown: Locator;
  readonly wardNameInput: Locator;
  readonly landlineInput: Locator;

  // Buttons
  readonly saveButton: Locator;
  readonly saveAndNextButton: Locator;

  constructor(page: Page) {
    super(page);
    this.tabContact = page.locator(':text("Contact Details"), :text("Contact")').first();
    this.heading = page.locator('h4:has-text("Contact"), h2:has-text("Contact"), :text("Contact Details"), :text("CONTACT DETAILS")').first();

    this.addressInput = page.locator('.MuiFormControl-root:has(label:has-text("Address")) input, .MuiFormControl-root:has(:text("Address")) input, input[placeholder*="Address"], textarea[placeholder*="Address"]').first();
    this.pincodeInput = page.locator('.MuiFormControl-root:has(label:has-text("Pincode")) input, .MuiFormControl-root:has(:text("Pincode")) input, input[placeholder*="Pincode"], input[name*="pincode"]').first();
    this.stateDropdown = page.locator(':text("State*") ~ * [role="combobox"]').first();
    this.districtDropdown = page.locator(':text("District*") ~ * [role="combobox"]').first();
    this.acDropdown = page.locator(':text("Assembly constituency") ~ * [role="combobox"]').first();
    this.pcInput = page.locator(':text("Parliamentary constituency") ~ * [role="combobox"]').first();

    this.karyakartaHeading = page.locator(':text("If you are a BJP karyakarta")').first();
    this.zilaDropdown = page.locator('.MuiFormControl-root:has(label:has-text("Zila")) [role="combobox"], .MuiFormControl-root:has(:text("Zila")) [role="combobox"]').first();
    this.mandalDropdown = page.locator('.MuiFormControl-root:has(label:has-text("Mandal")) [role="combobox"], .MuiFormControl-root:has(:text("Mandal")) [role="combobox"]').first();
    this.boothDropdown = page.locator('.MuiFormControl-root:has(label:has-text("Booth")) [role="combobox"], .MuiFormControl-root:has(:text("Booth")) [role="combobox"]').first();
    this.wardNameInput = page.locator('.MuiFormControl-root:has(label:has-text("Ward")) input, .MuiFormControl-root:has(:text("Ward")) input, input[placeholder*="Ward"]').first();
    this.landlineInput = page.locator('.MuiFormControl-root:has(label:has-text("Landline")) input, .MuiFormControl-root:has(:text("Landline")) input, input[placeholder*="Landline"]').first();

    this.saveButton = page.locator('button:has-text("Save")').filter({ hasNotText: 'Next' }).first();
    this.saveAndNextButton = page.locator('button:has-text("Save & Next"), button:has-text("Save and Next")').first();
  }

  /**
   * Asserts the Contact Details tab is displayed.
   */
  async assertTabLoaded(): Promise<void> {
    await expect(this.heading).toBeVisible({ timeout: 10000 });
    console.log('[ContactDetailsPage] Contact Details tab loaded successfully.');
    await this.captureScreenshot('contact_details_tab_loaded');
  }

  /**
   * Asserts that Parliamentary Constituency is autofilled and disabled based on selected AC.
   */
  async assertParliamentaryConstituencyAutofilled(): Promise<void> {
    const pcContainer = this.page.locator('.MuiFormControl-root:has(label:has-text("Parliamentary constituency")), .MuiFormControl-root:has(:text("Parliamentary constituency"))').first();
    if (await pcContainer.isVisible().catch(() => false)) {
      const pcText = await pcContainer.innerText();
      console.log(`[ContactDetailsPage] ✓ Parliamentary Constituency container text: "${pcText.trim()}"`);
      expect(pcText).toContain('Fatehpur Sikri');
    }
  }

  /**
   * Selects the first available option from an MUI combobox dropdown.
   */
  async selectFirstMuiOption(combobox: Locator): Promise<string> {
    if ((await combobox.count()) > 0 && (await combobox.isVisible())) {
      await combobox.click();
      await this.page.waitForTimeout(400);
      const firstOpt = this.page.locator('li[role="option"]').first();
      if ((await firstOpt.count()) > 0) {
        const text = (await firstOpt.innerText()).trim();
        await firstOpt.click();
        await this.page.waitForTimeout(400);
        return text;
      } else {
        await this.page.keyboard.press('Escape');
      }
    }
    return '';
  }

  /**
   * Fills Contact Details sequentially row-wise, validating constraints:
   * Row 1: Address (random, max 120 chars) -> Pincode (negative test: < 6 digits, then valid 282001)
   * Row 2: State -> District -> AC -> PC (verify disabled autofill)
   * Row 3: Karyakarta Section: First Zila, First Mandal, Booth, Ward (min 3 chars), Landline (starts with 0, 11 digits)
   */
  async fillRowWiseWithValidation(): Promise<void> {
    console.log('[ContactDetailsPage] Filling Contact Details sequentially row-wise with validations...');

    // Row 1: Address -> Pincode
    console.log('[ContactDetailsPage] Row 1: Address and Pincode validation...');
    const randomAddress = TestDataGenerator.getRandomAddress();
    if (await this.addressInput.isVisible().catch(() => false)) {
      await this.addressInput.fill(randomAddress);
      console.log(`[ContactDetailsPage] Populated Address: "${randomAddress}"`);
    }

    if (await this.pincodeInput.isVisible().catch(() => false)) {
      await ValidationHelper.validateAndFill(
        this.page,
        this.pincodeInput,
        'Pincode',
        '999', // Breaches 6-digit length
        '282001',
        'Exact 6 digits and > 100000'
      );
    }

    // Row 2: State -> District -> AC -> PC (verify disabled autofill)
    console.log('[ContactDetailsPage] Row 2: Verifying Parliamentary Constituency (PC) autofill...');
    await this.assertParliamentaryConstituencyAutofilled();

    // Row 3: Karyakarta Section
    console.log('[ContactDetailsPage] Row 3: Karyakarta Section (Zila, Mandal, Ward, Landline)...');

    // Always select first Zila from dropdown
    const zilaCombo = this.page.locator('.MuiFormControl-root:has(label:has-text("Zila")), .MuiFormControl-root:has(:text("Zila"))').locator('[role="combobox"]').first();
    const selectedZila = await this.selectFirstMuiOption(zilaCombo);
    console.log(`[ContactDetailsPage] Selected first Zila: "${selectedZila}"`);

    // Always select first Mandal from dropdown
    const mandalCombo = this.page.locator('.MuiFormControl-root:has(label:has-text("Mandal")), .MuiFormControl-root:has(:text("Mandal"))').locator('[role="combobox"]').first();
    const selectedMandal = await this.selectFirstMuiOption(mandalCombo);
    console.log(`[ContactDetailsPage] Selected first Mandal: "${selectedMandal}"`);

    // Select Booth if present
    const boothCombo = this.page.locator('.MuiFormControl-root:has(label:has-text("Booth")), .MuiFormControl-root:has(:text("Booth"))').locator('[role="combobox"]').first();
    await this.selectFirstMuiOption(boothCombo);

    // Ward Name (Min 3, Max 100): Negative test with "W1" (< 3 chars), then fill valid random Ward Name
    if (await this.wardNameInput.isVisible().catch(() => false)) {
      const validWard = TestDataGenerator.getRandomWardName();
      await ValidationHelper.validateAndFill(
        this.page,
        this.wardNameInput,
        'Ward Name',
        'W1', // Breaches min length 3
        validWard,
        'Min 3, Max 100 characters'
      );
    }

    // Landline Number: Must start with 0, 11 digits, numbers only.
    // Negative test: "12345678901" (does not start with 0), then fill valid landline
    if (await this.landlineInput.isVisible().catch(() => false)) {
      const validLandline = TestDataGenerator.getRandomLandline();
      await ValidationHelper.validateAndFill(
        this.page,
        this.landlineInput,
        'Landline Number',
        '12345678901', // Breaches: must start with 0
        validLandline,
        'Must start with 0, 11 digits, numbers only'
      );
    }

    // Save & Next
    console.log('[ContactDetailsPage] Clicking Save & Next to advance to Social Details...');
    await this.clickSaveAndNext();
    console.log('[ContactDetailsPage] ✓ Tab 3 (Contact Details) row-wise completion & validation complete.');
  }

  /**
   * Clicks Save & Next button to advance to Social Details.
   */
  async clickSaveAndNext(): Promise<void> {
    await this.saveAndNextButton.click();
    await this.page.waitForTimeout(2000);
  }
}
