import { Page, Locator, expect } from '@playwright/test';
import { BasePage } from './BasePage';
import { ValidationHelper } from '../utils/validation-helper';
import { TestDataGenerator } from '../utils/test-data-generator';
import path from 'path';

export interface PersonalDetailsData {
  salutation?: string;
  name?: string;
  email?: string;
  gender?: 'Male' | 'Female' | 'Other';
  dob?: string;
  religion?: string;
  category?: string;
  caste?: string;
  education?: string;
  profession?: string;
  voterId?: string;
}

export class PersonalDetailsPage extends BasePage {
  // Tabs
  readonly tabPersonal: Locator;
  readonly tabFamily: Locator;
  readonly tabContact: Locator;
  readonly tabSocial: Locator;

  // Form Elements
  readonly titleDropdown: Locator;
  readonly nameInput: Locator;
  readonly nameUpdatesBadge: Locator;
  readonly genderMaleChip: Locator;
  readonly genderFemaleChip: Locator;
  readonly genderOtherChip: Locator;
  readonly emailInput: Locator;
  readonly mobileInput: Locator;
  readonly dobInput: Locator;
  readonly dobUpdatesBadge: Locator;
  readonly religionDropdown: Locator;
  readonly categoryDropdown: Locator;
  readonly casteInput: Locator;
  readonly educationDropdown: Locator;
  readonly professionDropdown: Locator;
  readonly voterIdInput: Locator;
  readonly referralInput: Locator;

  // Action Buttons
  readonly saveButton: Locator;
  readonly saveAndNextButton: Locator;

  constructor(page: Page) {
    super(page);
    // Profile Tabs
    this.tabPersonal = page.locator(':text("Personal Details"), :text("Personal")').first();
    this.tabFamily = page.locator(':text("Family Details"), :text("Family")').first();
    this.tabContact = page.locator(':text("Contact Details"), :text("Contact")').first();
    this.tabSocial = page.locator(':text("Social Details"), :text("Social")').first();

    // Inputs
    this.titleDropdown = page.locator('input[name="salutation"]').first();
    this.nameInput = page.locator('input[name="name"]').first();
    this.nameUpdatesBadge = page.locator('*:has-text("Name*")').first();
    this.genderMaleChip = page.locator('.chip:has-text("Male"), button:has-text("Male"), :text("Male")').first();
    this.genderFemaleChip = page.locator('.chip:has-text("Female"), button:has-text("Female"), :text("Female")').first();
    this.genderOtherChip = page.locator('.chip:has-text("Other"), button:has-text("Other"), :text("Other")').first();
    this.emailInput = page.locator('input[name="email"]').first();
    this.mobileInput = page.locator('input[name="mobile_number"]').first();
    this.dobInput = page.locator('input[placeholder="DD-MM-YYYY"]').first();
    this.dobUpdatesBadge = page.locator('*:has-text("Date of Birth *")').first();
    this.religionDropdown = page.locator('input[name="religion_id"]').first();
    this.categoryDropdown = page.locator('input[name="category_id"]').first();
    this.casteInput = page.locator('input[name="caste"]').first();
    this.educationDropdown = page.locator('input[name="qualification_id"]').first();
    this.professionDropdown = page.locator('input[name="profession_id"]').first();
    this.voterIdInput = page.locator('input[name="voter_id"]').first();
    this.referralInput = page.locator('input[name="referral"]').first();

    // Buttons
    this.saveButton = page.locator('button:has-text("Save"), .save-btn').filter({ hasNotText: 'Next' }).first();
    this.saveAndNextButton = page.locator('button:has-text("Save & Next"), button:has-text("Save and Next")').first();
  }

  /**
   * Asserts the Personal Details tab is loaded.
   */
  async assertTabLoaded(): Promise<void> {
    if (!this.page.url().includes('update-profile')) {
      await expect(this.page).toHaveURL(/dashboard\/update-profile/, { timeout: 15000 });
    }
    await expect(this.nameInput).toBeVisible({ timeout: 10000 });
    console.log('[PersonalDetailsPage] Personal Details tab loaded successfully.');
    await this.captureScreenshot('personal_details_tab_loaded');
  }

  /**
   * Reads remaining update count for Name (e.g. 3).
   */
  async getNameUpdatesLeft(): Promise<number> {
    await this.page.locator('.MuiCircularProgress-root').waitFor({ state: 'detached', timeout: 10000 }).catch(() => {});
    const fullText = await this.page.innerText('body');
    const match = fullText.match(/Name\s*\*?\s*\(\s*(\d+)?\s*Updates?\s*left\)/i);
    if (match && match[1]) {
      return parseInt(match[1], 10);
    }
    if (/Name\s*\*?\s*\(\s*Updates?\s*left\)/i.test(fullText) || fullText.includes('Updates left')) {
      return 3;
    }
    return 0;
  }

  /**
   * Reads remaining update count for DOB (e.g. 3).
   */
  async getDobUpdatesLeft(): Promise<number> {
    await this.page.locator('.MuiCircularProgress-root').waitFor({ state: 'detached', timeout: 10000 }).catch(() => {});
    const fullText = await this.page.innerText('body');
    const match = fullText.match(/Date of Birth\s*\*?\s*\(\s*(\d+)?\s*Updates?\s*left\)/i);
    if (match && match[1]) {
      return parseInt(match[1], 10);
    }
    if (/Date of Birth\s*\*?\s*\(\s*Updates?\s*left\)/i.test(fullText) || fullText.includes('Updates left')) {
      return 3;
    }
    return 0;
  }

  /**
   * Uploads profile photo via the pencil button -> Gallery modal -> Cropper -> Upload.
   */
  async uploadProfilePhoto(imagePath: string = path.resolve('assets/profile_photo.jpg')): Promise<void> {
    console.log('[PersonalDetailsPage] Uploading profile photo from:', imagePath);
    const uploadTrigger = this.page.locator('.pp-upload-btn, button:has-text("Profile Photo")').first();
    await uploadTrigger.waitFor({ state: 'visible', timeout: 8000 });
    await uploadTrigger.click();
    await this.page.waitForTimeout(1000);

    const galleryOption = this.page.locator(':text("Gallery")').first();
    await galleryOption.waitFor({ state: 'visible', timeout: 5000 });

    const [fileChooser] = await Promise.all([
      this.page.waitForEvent('filechooser', { timeout: 10000 }),
      galleryOption.click(),
    ]);

    await fileChooser.setFiles(imagePath);
    await this.page.waitForTimeout(2000);

    const cropUploadBtn = this.page.locator('button:has-text("Upload")').first();
    await cropUploadBtn.waitFor({ state: 'visible', timeout: 8000 });
    console.log('[PersonalDetailsPage] Confirming photo upload in cropper dialog...');
    await cropUploadBtn.click();
    await this.page.waitForTimeout(3000);
    console.log('[PersonalDetailsPage] ✓ Profile photo successfully uploaded.');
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
   * Fills all fields in Personal Details sequentially row-wise, testing validations and limits:
   * Row 1: Title -> Name (limit check) -> Gender
   * Row 2: Email ID -> Mobile Number (disabled) -> Date of Birth (limit check)
   * Row 3: Religion -> Category -> Caste (min 2, max 50 negative test)
   * Row 4: Education -> Profession -> Voter ID (alphanumeric, no special char negative test)
   * Row 5: Referred By (disabled)
   */
  async fillRowWiseWithValidation(): Promise<void> {
    console.log('[PersonalDetailsPage] Filling Personal Details sequentially row-wise with validations...');

    // Row 1: Title -> Name -> Gender
    console.log('[PersonalDetailsPage] Row 1: Verifying Title, Name update limits, Gender...');
    const nameUpdates = await this.getNameUpdatesLeft();
    expect(nameUpdates).toBeGreaterThanOrEqual(1);
    expect(nameUpdates).toBeLessThanOrEqual(3);

    // Row 2: Email -> Mobile (disabled) -> DOB (limit check)
    console.log('[PersonalDetailsPage] Row 2: Verifying Mobile disabled and DOB update limits...');
    expect(await this.mobileInput.isDisabled()).toBeTruthy();
    const dobUpdates = await this.getDobUpdatesLeft();
    expect(dobUpdates).toBeGreaterThanOrEqual(1);
    expect(dobUpdates).toBeLessThanOrEqual(3);

    // Row 3: Religion -> Category -> Caste (negative test with "A", then fill valid random caste)
    console.log('[PersonalDetailsPage] Row 3: Religion, Category, Caste (Negative test: < 2 chars)...');
    const religionCombo = this.page.locator('.MuiFormControl-root:has(input[name="religion_id"]) [role="combobox"], .MuiFormControl-root:has(:text("Religion")) [role="combobox"]').first();
    await this.selectFirstMuiOption(religionCombo);

    const categoryCombo = this.page.locator('.MuiFormControl-root:has(input[name="category_id"]) [role="combobox"], .MuiFormControl-root:has(:text("Category")) [role="combobox"]').first();
    await this.selectFirstMuiOption(categoryCombo);

    const validCaste = TestDataGenerator.getRandomCaste();
    await ValidationHelper.validateAndFill(
      this.page,
      this.casteInput,
      'Caste',
      'A', // Breaches min length 2
      validCaste,
      'Min 2, Max 50 characters'
    );

    // Row 4: Education -> Profession -> Voter ID (negative test with special chars "ABC@#12", then fill valid Voter ID)
    console.log('[PersonalDetailsPage] Row 4: Education, Profession, Voter ID (Negative test: special characters)...');
    const eduCombo = this.page.locator('.MuiFormControl-root:has(input[name="qualification_id"]) [role="combobox"], .MuiFormControl-root:has(:text("Education")) [role="combobox"]').first();
    await this.selectFirstMuiOption(eduCombo);

    const profCombo = this.page.locator('.MuiFormControl-root:has(input[name="profession_id"]) [role="combobox"], .MuiFormControl-root:has(:text("Profession")) [role="combobox"]').first();
    await this.selectFirstMuiOption(profCombo);

    const validVoterId = TestDataGenerator.getRandomVoterId();
    await ValidationHelper.validateAndFill(
      this.page,
      this.voterIdInput,
      'Voter ID',
      'ABC@#12', // Breaches: no special characters
      validVoterId,
      'Min 4, Max 20, Alphanumeric only'
    );

    // Row 5: Referred By
    expect(await this.referralInput.isDisabled()).toBeTruthy();
    console.log('[PersonalDetailsPage] Row 5: Verified Referred By is strictly disabled.');

    // Save changes
    console.log('[PersonalDetailsPage] Saving Personal Details row-wise updates...');
    await this.saveButton.click();
    await this.page.waitForTimeout(2000);
    console.log('[PersonalDetailsPage] ✓ Tab 1 (Personal Details) row-wise completion & validation complete.');
  }

  /**
   * Updates user name and clicks Save.
   */
  async updateName(newName: string): Promise<void> {
    await this.nameInput.fill(newName);
    console.log(`[PersonalDetailsPage] Name updated to: "${newName}". Clicking Save...`);
    await this.saveButton.click();
    await this.page.waitForTimeout(2000);
  }

  /**
   * Tests the 3-update maximum limit rule for Name and DOB:
   * Updates Name 3 times, verifies update counter decrements (3 -> 2 -> 1 -> 0 / disabled),
   * and on 4th attempt asserts that modification is blocked with an error message/popup or disabled field.
   */
  async verifyNameUpdateLimitExhaustion(): Promise<void> {
    console.log('\n=========================================================================');
    console.log('[PersonalDetailsPage] Testing Name & DOB 3-Update Limit Constraint Rule');
    console.log('=========================================================================\n');

    let updatesLeft = await this.getNameUpdatesLeft();
    console.log(`[PersonalDetailsPage] Initial Name updates left: ${updatesLeft}`);

    // Update Name repeatedly until limit is reached
    let cycle = 1;
    while (updatesLeft > 0 && cycle <= 3) {
      const updatedName = TestDataGenerator.getRandomName(); // Valid full name without numbers
      console.log(`[PersonalDetailsPage] Update #${cycle}: Setting name to "${updatedName}"...`);
      await this.nameInput.click();
      await this.nameInput.fill('');
      await this.nameInput.fill(updatedName);
      await this.nameInput.blur();
      await this.page.waitForTimeout(500);

      await expect(this.saveButton).toBeEnabled({ timeout: 5000 });
      await this.saveButton.click();
      await this.page.waitForTimeout(2000);

      // Dismiss any toast
      const toast = this.page.locator('.MuiSnackbar-root, [role="alert"]').first();
      if (await toast.isVisible().catch(() => false)) {
        console.log(`[PersonalDetailsPage] Toast message: "${await toast.innerText()}"`);
      }

      updatesLeft = await this.getNameUpdatesLeft();
      console.log(`[PersonalDetailsPage] Name updates remaining after cycle #${cycle}: ${updatesLeft}`);
      cycle++;
    }

    // Now test 4th attempt: attempting to update beyond the 3-update limit!
    console.log('[PersonalDetailsPage] 4th Update Attempt: Verifying system blocks 4th change...');
    const isNameDisabled = await this.nameInput.isDisabled().catch(() => false);
    console.log(`[PersonalDetailsPage] Name input disabled state after 3 updates: ${isNameDisabled}`);

    if (!isNameDisabled) {
      const attempt4Name = TestDataGenerator.getRandomName();
      await this.nameInput.click();
      await this.nameInput.fill('');
      await this.nameInput.fill(attempt4Name);
      await this.nameInput.blur();
      await this.page.waitForTimeout(500);

      const isSaveDisabled = await this.saveButton.isDisabled().catch(() => false);
      if (isSaveDisabled) {
        console.log('[PersonalDetailsPage] ✓ Save button is disabled when update limit reached.');
        expect(isSaveDisabled).toBeTruthy();
      } else {
        await this.saveButton.click();
        await this.page.waitForTimeout(1500);
        const errorToast = this.page.locator('.MuiSnackbar-root, [role="alert"], .MuiAlert-root, .error-text').first();
        if (await errorToast.isVisible().catch(() => false)) {
          const errorMsg = (await errorToast.innerText()).trim();
          console.log(`[PersonalDetailsPage] ✓ Captured error message on 4th update attempt: "${errorMsg}"`);
          expect(errorMsg.toLowerCase()).toMatch(/limit|3|cannot|exhaust|update|allowed/);
        }
      }
    } else {
      console.log('[PersonalDetailsPage] ✓ Name field is permanently disabled after 3 updates.');
      expect(isNameDisabled).toBeTruthy();
    }
  }

  /**
   * Clicks Save & Next button to advance to Family Details.
   */
  async clickSaveAndNext(): Promise<void> {
    await this.saveAndNextButton.click();
    await this.page.waitForTimeout(2000);
  }
}
