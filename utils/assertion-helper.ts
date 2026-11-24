import { expect } from '@playwright/test';

/**
 * Reusable enterprise assertions for BJP Membership Portal.
 */
export class AssertionHelper {
  /**
   * Asserts that a phone number string matches the portal's masked pattern (e.g. "50******12").
   */
  static assertMaskedMobile(phone: string): void {
    const clean = phone.replace(/\s+/g, '').replace(/^\+91/, '');
    const maskedRegex = /^\d{2}\*{6}\d{2}$/;
    expect(clean, `Expected phone "${phone}" to match masked pattern (e.g. 50******12)`).toMatch(maskedRegex);
  }

  /**
   * Asserts that a membership ID matches the portal's masked pattern (e.g. "70****2390" or "71******39").
   */
  static assertMaskedMembershipId(id: string): void {
    const maskedRegex = /^\d{2}\*{4,6}\d{2,4}$/;
    expect(id, `Expected membership ID "${id}" to match masked pattern (e.g. 70****2390 or 71******39)`).toMatch(maskedRegex);
  }

  /**
   * Asserts that a referral URL is properly formed.
   */
  static assertReferralUrl(url: string): void {
    expect(url, 'Referral URL should point to Narendra Modi portal referral link').toContain('narendramodi.in/bjpsadasyata2024/');
  }

  /**
   * Asserts that the referral code is an alphanumeric string.
   */
  static assertReferralCode(code: string): void {
    expect(code).not.toBe('N/A');
    expect(code).toMatch(/^[A-Z0-9]{4,10}$/);
  }

  /**
   * Asserts that the expiry days count displayed in the UI matches the expected formula
   * (difference between current date and 2030-09-02) within a 1-day tolerance.
   */
  static assertExpiryDays(actualDays: number, expectedDays: number, tolerance: number = 1): void {
    const diff = Math.abs(actualDays - expectedDays);
    expect(
      diff <= tolerance,
      `Displayed expiry days (${actualDays}) deviates from calculated days (${expectedDays}) by more than ${tolerance} day(s)`
    ).toBeTruthy();
  }
}
