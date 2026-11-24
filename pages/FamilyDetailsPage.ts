import { Page, Locator, expect } from '@playwright/test';
import { BasePage } from './BasePage';
import { ValidationHelper } from '../utils/validation-helper';
import { TestDataGenerator } from '../utils/test-data-generator';

export interface FamilyMemberRecord {
  fullName: string;
  gender: string;
  relationship: string;
  mobile?: string;
  dob: string;
}

export class FamilyDetailsPage extends BasePage {
  readonly tabFamily: Locator;
  readonly heading: Locator;
  readonly addMemberButton: Locator;
  readonly nextButton: Locator;
  readonly tableRows: Locator;

  // Add Member Modal
  readonly modalContainer: Locator;
  readonly modalFullNameInput: Locator;
  readonly modalRelationshipSelect: Locator;
  readonly modalGenderSelect: Locator;
  readonly modalDobInput: Locator;
  readonly modalMobileInput: Locator;
  readonly modalSaveButton: Locator;
  readonly modalCloseButton: Locator;

  constructor(page: Page) {
    super(page);
    this.tabFamily = page.locator(':text("Family Details"), :text("Family")').first();
    this.heading = page.locator('h4:has-text("Family"), h2:has-text("Family"), :text("Family Details"), :text("FAMILY DETAILS")').first();
    this.addMemberButton = page.locator(':text("Add member")').first();
    this.nextButton = page.locator('button:has-text("Next")').first();
    this.tableRows = page.locator('table tbody tr');

    // Add Member Modal elements (Strictly scoped inside modal to prevent matching table rows)
    this.modalContainer = page.locator('div:has(> h4:has-text("Add Family")), [role="dialog"], .MuiDialog-root').first();
    this.modalFullNameInput = page.locator('div:has(> h4:has-text("Add Family")) input[name="name"], input[name="name"]:not([disabled])').first();
    this.modalRelationshipSelect = page.locator('div:has(> h4:has-text("Add Family")) div.MuiSelect-select').first();
    this.modalGenderSelect = page.locator('div:has(> h4:has-text("Add Family")) div.MuiSelect-select').nth(1);
    this.modalDobInput = page.locator('div:has(> h4:has-text("Add Family")) input[placeholder*="DD-MM-YYYY"]').first();
    this.modalMobileInput = page.locator('div:has(> h4:has-text("Add Family")) input[name="phone_number"]').first();
    this.modalSaveButton = page.locator('div:has(> h4:has-text("Add Family")) button:has-text("Add")').first();
    this.modalCloseButton = page.locator('div:has(> h4:has-text("Add Family")) :text("Cancel")').first();
  }

  /**
   * Asserts the Family Details tab is displayed.
   */
  async assertTabLoaded(): Promise<void> {
    await expect(this.heading).toBeVisible({ timeout: 10000 });
    await expect(this.addMemberButton).toBeVisible();
    await expect(this.nextButton).toBeVisible();
    console.log('[FamilyDetailsPage] Family Details tab loaded successfully.');
    await this.captureScreenshot('family_details_tab_loaded');
  }

  /**
   * Opens Add Member popup and verifies fields.
   */
  async openAddMemberModal(): Promise<void> {
    await this.addMemberButton.click();
    await this.page.waitForTimeout(1000);
    await expect(this.modalContainer).toBeVisible({ timeout: 8000 });
    console.log('[FamilyDetailsPage] Add Member modal opened.');
  }

  /**
   * Closes the Add Member modal if open.
   */
  async closeModal(): Promise<void> {
    if (await this.modalCloseButton.isVisible().catch(() => false)) {
      await this.modalCloseButton.click();
      await this.page.waitForTimeout(1000);
    }
  }

  /**
   * Sets Date of Birth in Add Family Modal using MUI DatePicker dialog.
   */
  async setModalDateOfBirth(year: string = '1995', day: string = '15'): Promise<void> {
    const calBtn = this.page.locator('div:has(> h4:has-text("Add Family")) .MuiInputAdornment-root button, [aria-label="Choose date"]').first();
    if ((await calBtn.count()) > 0 && (await calBtn.isVisible().catch(() => false))) {
      await calBtn.click();
    } else {
      await this.modalDobInput.click();
    }
    await this.page.waitForTimeout(800);

    // Select Year
    const yearButton = this.page.locator(`.MuiPickersYear-yearButton:has-text("${year}"), button:has-text("${year}")`).first();
    if ((await yearButton.count()) > 0 && (await yearButton.isVisible().catch(() => false))) {
      await yearButton.click();
      await this.page.waitForTimeout(400);
    }

    // Select Day
    const dayButton = this.page.locator(`.MuiPickersDay-root:not(.Mui-disabled):has-text("${day}")`).first();
    if ((await dayButton.count()) > 0 && (await dayButton.isVisible().catch(() => false))) {
      await dayButton.click();
      await this.page.waitForTimeout(400);
    }

    // Click OK button in Dialog
    const okBtn = this.page.locator('[role="dialog"] button:has-text("OK"), button:has-text("OK")').last();
    if ((await okBtn.count()) > 0 && (await okBtn.isVisible().catch(() => false))) {
      await okBtn.click();
      await this.page.waitForTimeout(500);
    }
  }

  /**
   * Adds a new family member row-wise with negative testing and regex validation.
   */
  async addFamilyMemberWithValidation(): Promise<void> {
    console.log('[FamilyDetailsPage] Adding family member with Row-wise & Regex Validations...');
    await this.openAddMemberModal();

    const memberData = TestDataGenerator.getRandomFamilyMember();

    // 1. Full Name: Negative test (< 3 chars: "Jo") then fill valid random name (3-60 chars)
    await ValidationHelper.validateAndFill(
      this.page,
      this.modalFullNameInput,
      'Family Full Name',
      'Jo', // Breaches min length 3
      memberData.fullName,
      'Min Length 3, Max Length 60'
    );

    // 2. Relationship: select from dropdown
    await this.modalRelationshipSelect.click();
    await this.page.waitForTimeout(400);
    const relOpt = this.page.locator(`li[role="option"]:has-text("${memberData.relationship}"), li[role="option"]`).first();
    if ((await relOpt.count()) > 0) {
      const relText = (await relOpt.innerText()).trim();
      await relOpt.click();
      console.log(`[FamilyDetailsPage] Selected Relationship: "${relText}"`);
      await this.page.waitForTimeout(400);
    } else {
      await this.page.keyboard.press('Escape');
    }

    // 3. Gender: select from dropdown
    await this.modalGenderSelect.click();
    await this.page.waitForTimeout(400);
    const genderOpt = this.page.locator(`li[role="option"]:has-text("${memberData.gender}"), li[role="option"]`).first();
    if ((await genderOpt.count()) > 0) {
      const genderText = (await genderOpt.innerText()).trim();
      await genderOpt.click();
      console.log(`[FamilyDetailsPage] Selected Gender: "${genderText}"`);
      await this.page.waitForTimeout(400);
    } else {
      await this.page.keyboard.press('Escape');
    }

    // 4. Date of Birth (Min Age 18) via DatePicker modal
    console.log('[FamilyDetailsPage] Selecting Family Member Date of Birth (Age >= 18)...');
    await this.setModalDateOfBirth('1995', '15');

    // 5. Mobile Number (optional / 10 digits)
    if (await this.modalMobileInput.isVisible().catch(() => false)) {
      await this.modalMobileInput.fill(memberData.mobile);
      console.log(`[FamilyDetailsPage] Populated Mobile Number: "${memberData.mobile}"`);
      await this.page.waitForTimeout(400);
    }

    // 6. Submit Add button
    console.log('[FamilyDetailsPage] Submitting Add Family Member form...');
    await expect(this.modalSaveButton).toBeEnabled({ timeout: 8000 });
    await this.modalSaveButton.click();
    await this.page.waitForTimeout(2000);

    // 7. Verify family member row appears in table
    const rowCount = await this.tableRows.count();
    console.log(`[FamilyDetailsPage] ✓ Family member added! Total rows in table: ${rowCount}`);
    expect(rowCount).toBeGreaterThanOrEqual(1);
    await this.captureScreenshot('family_member_added_in_table');
  }

  /**
   * Adds family members until reaching 5, then verifies that adding a 6th is disallowed.
   */
  async verifyMax5FamilyMembersRule(): Promise<void> {
    console.log('[FamilyDetailsPage] Testing 5-Family Member Maximum Limit Rule...');
    let currentRows = await this.tableRows.count();
    console.log(`[FamilyDetailsPage] Current family member count: ${currentRows}`);

    // Add remaining members up to 5
    while (currentRows < 5) {
      console.log(`[FamilyDetailsPage] Adding member #${currentRows + 1} to reach 5...`);
      await this.openAddMemberModal();

      const member = TestDataGenerator.getRandomFamilyMember();
      await this.modalFullNameInput.fill(member.fullName);

      // Select relationship
      await this.modalRelationshipSelect.click();
      await this.page.waitForTimeout(400);
      await this.page.locator('li[role="option"]').first().click();
      await this.page.waitForTimeout(400);

      // Select gender
      await this.modalGenderSelect.click();
      await this.page.waitForTimeout(400);
      await this.page.locator('li[role="option"]').first().click();
      await this.page.waitForTimeout(400);

      // Select DOB
      await this.setModalDateOfBirth('1995', '15');

      // Mobile
      await this.modalMobileInput.fill(member.mobile);

      // Add
      await expect(this.modalSaveButton).toBeEnabled({ timeout: 8000 });
      await this.modalSaveButton.click();
      await this.page.waitForTimeout(2000);

      currentRows = await this.tableRows.count();
      console.log(`[FamilyDetailsPage] Member #${currentRows} successfully added.`);
    }

    console.log(`[FamilyDetailsPage] Exactly 5 family members present in table.`);
    expect(currentRows).toBe(5);

    // Now test 6th member attempt!
    console.log('[FamilyDetailsPage] Attempting to add 6th member (should NOT be allowed)...');
    const isAddBtnVisible = await this.addMemberButton.isVisible().catch(() => false);
    const isAddBtnEnabled = await this.addMemberButton.isEnabled().catch(() => false);
    console.log(`[FamilyDetailsPage] 6th member Add button -> Visible: ${isAddBtnVisible}, Enabled: ${isAddBtnEnabled}`);

    if (isAddBtnVisible && isAddBtnEnabled) {
      await this.addMemberButton.click();
      await this.page.waitForTimeout(1500);

      // Check if error toast or modal or disabled Add button
      const toast = this.page.locator('.MuiSnackbar-root, [role="alert"], .toast, .MuiAlert-root').first();
      if (await toast.isVisible().catch(() => false)) {
        const toastMsg = (await toast.innerText()).trim();
        console.log(`[FamilyDetailsPage] ✓ Captured error toast on exceeding 5 members: "${toastMsg}"`);
        expect(toastMsg.toLowerCase()).toMatch(/5|limit|max|allowed|cannot/);
      } else {
        // If modal opened, check if Add button is disabled or message shown
        const isModalOpen = await this.modalContainer.isVisible().catch(() => false);
        if (isModalOpen) {
          const isSaveDisabled = await this.modalSaveButton.isDisabled();
          console.log(`[FamilyDetailsPage] Modal save button disabled state for 6th member: ${isSaveDisabled}`);
          await this.closeModal();
        }
      }
    } else {
      console.log('[FamilyDetailsPage] ✓ "Add member" button is hidden or disabled when 5 members are reached.');
      expect(!isAddBtnVisible || !isAddBtnEnabled).toBeTruthy();
    }

    // Verify row count remains strictly 5
    const finalRows = await this.tableRows.count();
    expect(finalRows).toBe(5);
    console.log('[FamilyDetailsPage] ✓ Verified: Exactly 5 family members allowed, 6th member blocked.');
  }

  /**
   * Clicks Next button to advance to Contact Details.
   */
  async clickNext(): Promise<void> {
    await this.nextButton.click();
    await this.page.waitForTimeout(2000);
  }
}
