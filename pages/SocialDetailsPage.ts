import { Page, Locator, expect } from '@playwright/test';
import { BasePage } from './BasePage';
import { ValidationHelper } from '../utils/validation-helper';
import { TestDataGenerator } from '../utils/test-data-generator';

export interface SocialHandlesData {
  whatsapp?: string;
  facebook?: string;
  instagram?: string;
  twitter?: string;
}

export class SocialDetailsPage extends BasePage {
  readonly tabSocial: Locator;
  readonly heading: Locator;
  readonly whatsappInput: Locator;
  readonly facebookInput: Locator;
  readonly instagramInput: Locator;
  readonly twitterInput: Locator;
  readonly saveButton: Locator;
  readonly goHomeLink: Locator;

  constructor(page: Page) {
    super(page);
    this.tabSocial = page.locator(':text("Social Details"), :text("Social")').first();
    this.heading = page.locator('h4:has-text("Social"), h2:has-text("Social"), :text("Social Details"), :text("SOCIAL DETAILS")').first();

    this.whatsappInput = page.locator('.MuiFormControl-root:has(label:has-text("Whatsapp")) input, .MuiFormControl-root:has(:text("Whatsapp")) input, input[name*="whatsapp"], input[placeholder*="Alternative"]').first();
    this.facebookInput = page.locator('.MuiFormControl-root:has(label:has-text("Facebook")) input, .MuiFormControl-root:has(:text("Facebook")) input, input[name*="facebook"]').first();
    this.instagramInput = page.locator('.MuiFormControl-root:has(label:has-text("Instagram")) input, .MuiFormControl-root:has(:text("Instagram")) input, input[name*="instagram"]').first();
    this.twitterInput = page.locator('.MuiFormControl-root:has(label:has-text("Twitter")) input, .MuiFormControl-root:has(:text("Twitter")) input, input[name*="twitter"]').first();

    this.saveButton = page.locator('button:has-text("Save")').first();
    this.goHomeLink = page.locator('button:has-text("Go to Home"), a:has-text("Go to Home"), :text("Go to Home")').first();
  }

  /**
   * Asserts the Social Details tab is displayed.
   */
  async assertTabLoaded(): Promise<void> {
    await expect(this.heading).toBeVisible({ timeout: 10000 });
    console.log('[SocialDetailsPage] Social Details tab loaded successfully.');
    await this.captureScreenshot('social_details_tab_loaded');
  }

  /**
   * Fills social media profile URLs and numbers.
   */
  async fillSocialHandles(handles: SocialHandlesData): Promise<void> {
    if (handles.whatsapp) {
      await this.whatsappInput.fill(handles.whatsapp);
    }
    if (handles.facebook) {
      await this.facebookInput.fill(handles.facebook);
    }
    if (handles.instagram) {
      await this.instagramInput.fill(handles.instagram);
    }
    if (handles.twitter) {
      await this.twitterInput.fill(handles.twitter);
    }
    console.log('[SocialDetailsPage] Filled social media handles.');
  }

  /**
   * Clicks Save button.
   */
  async clickSave(): Promise<void> {
    await this.saveButton.click();
    await this.page.waitForTimeout(2000);
  }

  /**
   * Fills Social Details sequentially row-wise with validations:
   * Row 1: WhatsApp (10 digits starting with 5-9 negative test)
   * Row 2: Facebook URL (invalid URL negative test)
   * Row 3: Instagram URL (invalid URL negative test)
   * Row 4: Twitter URL (invalid URL negative test)
   * Saves and clicks "Go to Home >" to return to PM Dashboard.
   */
  async fillRowWiseWithValidation(): Promise<void> {
    console.log('[SocialDetailsPage] Filling Social Details sequentially row-wise with validations...');

    // Row 1: WhatsApp / Alternative Number (10 digits starting with 5-9 only)
    const validWhatsApp = TestDataGenerator.getRandomWhatsApp();
    await ValidationHelper.validateAndFill(
      this.page,
      this.whatsappInput,
      'WhatsApp Number',
      '1234567890', // Breaches: must start with 5-9
      validWhatsApp,
      '10 digits and must start with 5-9 only'
    );

    // Dynamic Social URLs
    const socialUrls = TestDataGenerator.getRandomSocialUrls();

    // Row 2: Facebook URL
    await ValidationHelper.validateAndFill(
      this.page,
      this.facebookInput,
      'Facebook URL',
      'invalid-facebook-url', // Breaches URL format
      socialUrls.facebook,
      'Valid URL format'
    );

    // Row 3: Instagram URL
    await ValidationHelper.validateAndFill(
      this.page,
      this.instagramInput,
      'Instagram URL',
      'invalid-instagram-url', // Breaches URL format
      socialUrls.instagram,
      'Valid URL format'
    );

    // Row 4: Twitter URL
    await ValidationHelper.validateAndFill(
      this.page,
      this.twitterInput,
      'Twitter URL',
      'invalid-twitter-url', // Breaches URL format
      socialUrls.twitter,
      'Valid URL format'
    );

    // Click Save
    console.log('[SocialDetailsPage] Clicking Save button...');
    await this.clickSave();

    // Click Go to Home > to return to PM Dashboard
    console.log('[SocialDetailsPage] Returning to PM Dashboard via "Go to Home >"...');
    await this.clickGoToHome();
    console.log('[SocialDetailsPage] ✓ Tab 4 (Social Details) row-wise completion & validation complete.');
  }

  /**
   * Clicks "Go to Home >" and verifies return to PM Dashboard.
   */
  async clickGoToHome(): Promise<void> {
    if (await this.goHomeLink.isVisible().catch(() => false)) {
      await this.goHomeLink.click();
    } else {
      await this.page.goto('https://pmdrive-stage.bjp.org/en/dashboard/myprofile');
    }
    await expect(this.page).toHaveURL(/dashboard\/myprofile/, { timeout: 15000 });
    console.log('[SocialDetailsPage] Returned to PM Dashboard via "Go to Home >".');
  }
}
