export class CommonHelper {
  /**
   * Calculates the expected remaining days between the current date and 02 September 2030.
   */
  static calculateExpectedExpiryDays(): number {
    const today = new Date();
    // Midnight reset for consistent date-only difference
    const startOfToday = new Date(today.getFullYear(), today.getMonth(), today.getDate());
    const targetExpiryDate = new Date(2030, 8, 2); // Month is 0-indexed (8 = September)

    const diffTime = targetExpiryDate.getTime() - startOfToday.getTime();
    const diffDays = Math.ceil(diffTime / (1000 * 60 * 60 * 24));
    return diffDays;
  }

  /**
   * Validates if a string adheres to the standard masking format (e.g. 70****2390 or 50******12).
   */
  static isMasked(value: string): boolean {
    return /\d{2}\*+\d{2}/.test(value);
  }

  /**
   * Formats a phone number into the expected masked display format.
   */
  static maskPhone(phone: string): string {
    if (phone.length < 4) return phone;
    const firstTwo = phone.slice(0, 2);
    const lastTwo = phone.slice(-2);
    return `${firstTwo}******${lastTwo}`;
  }
}
