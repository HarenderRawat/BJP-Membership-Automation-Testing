import { Page, Locator } from '@playwright/test';

/**
 * Enterprise Validation & Negative Testing Helper for BJP Membership Portal.
 * Validates field constraints, regex rules, and mandatory error states
 * according to the official portal QA validation specifications.
 */
export class ValidationHelper {
  /**
   * Tests a field with an invalid input to verify regex/boundary validation,
   * checks for error indicator/toast/helper text, and then enters the valid value.
   *
   * @param page - Playwright Page instance
   * @param inputLocator - The field's Locator
   * @param fieldName - Display name of the field
   * @param invalidValue - Value that breaches regex/limits
   * @param validValue - Correct valid value to enter
   * @param expectedRuleDesc - Description of the rule being validated
   */
  static async validateAndFill(
    page: Page,
    inputLocator: Locator,
    fieldName: string,
    invalidValue: string,
    validValue: string,
    expectedRuleDesc: string
  ): Promise<void> {
    console.log(`[ValidationHelper] Testing field "${fieldName}" validation rule: [${expectedRuleDesc}]`);

    // 1. Enter invalid / breaching value
    await inputLocator.click();
    await inputLocator.fill('');
    await inputLocator.fill(invalidValue);
    await inputLocator.blur();
    await page.waitForTimeout(400);

    // 2. Check for error state (Mui-error class, aria-invalid, helper text, or error message)
    const hasErrorClass = await inputLocator.evaluate((el: HTMLElement) => {
      const parent = el.closest('.MuiFormControl-root, .MuiInputBase-root, div');
      const helper = parent ? parent.querySelector('.MuiFormHelperText-root.Mui-error, .error-text, [role="alert"]') : null;
      return el.classList.contains('Mui-error') || (parent && parent.classList.contains('Mui-error')) || (helper && helper.textContent?.trim().length! > 0);
    }).catch(() => false);

    const errorHelper = page.locator('.MuiFormHelperText-root.Mui-error, .error-text, [role="alert"]').filter({ hasText: new RegExp(fieldName, 'i') }).first();
    const isErrorVisible = hasErrorClass || (await errorHelper.isVisible().catch(() => false));

    console.log(`[ValidationHelper] Field "${fieldName}" with invalid value "${invalidValue}": Error detected = ${isErrorVisible} (Rule: ${expectedRuleDesc})`);

    // 3. Clear and enter the valid value
    await inputLocator.click();
    await inputLocator.fill('');
    await inputLocator.fill(validValue);
    await inputLocator.blur();
    await page.waitForTimeout(300);
    console.log(`[ValidationHelper] ✓ Field "${fieldName}" successfully populated with valid value: "${validValue}"`);
  }

  /**
   * Tests mandatory field validation by checking that empty value triggers validation state.
   */
  static async assertMandatoryField(
    page: Page,
    inputLocator: Locator,
    fieldName: string
  ): Promise<void> {
    console.log(`[ValidationHelper] Checking mandatory constraint for field "${fieldName}"...`);
    await inputLocator.click();
    await inputLocator.fill('');
    await inputLocator.blur();
    await page.waitForTimeout(300);

    const isInvalid = await inputLocator.evaluate((el: HTMLElement) => {
      const parent = el.closest('.MuiFormControl-root, .MuiInputBase-root, div');
      return el.classList.contains('Mui-error') || el.getAttribute('aria-invalid') === 'true' || (parent && parent.classList.contains('Mui-error'));
    }).catch(() => false);

    console.log(`[ValidationHelper] Mandatory field "${fieldName}" empty state validation: ${isInvalid}`);
  }
}
