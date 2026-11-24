/**
 * Test Data Generator for BJP Membership Automation.
 * Generates realistic randomized user details for dynamic form filling,
 * while respecting fixed constraints (State, District, AC, Email)
 * and validation specifications.
 */

const firstNames = ['Vikram', 'Amitabh', 'Suresh', 'Rajesh', 'Alok', 'Manoj', 'Deepak', 'Sanjay', 'Sunil', 'Pradeep'];
const lastNames = ['Sharma', 'Verma', 'Patel', 'Singh', 'Gupta', 'Mishra', 'Pandey', 'Tiwari', 'Chauhan', 'Saxena'];
const familyFirstNames = ['Sunita', 'Pooja', 'Anjali', 'Kavita', 'Rekha', 'Meena', 'Rani', 'Suman', 'Neha', 'Priyanka'];
const castes = ['Brahmin', 'Kshatriya', 'Vaishya', 'Kayastha', 'Yadav', 'Gupta', 'Verma', 'Chauhan', 'Mishra'];
const streets = ['Civil Lines', 'MG Road', 'Gandhi Nagar', 'Subhash Nagar', 'Nehru Colony', 'Shastri Nagar', 'Green Park'];

export class TestDataGenerator {
  /**
   * Generates a random realistic full name (3-60 chars).
   */
  static getRandomName(): string {
    const fn = firstNames[Math.floor(Math.random() * firstNames.length)];
    const ln = lastNames[Math.floor(Math.random() * lastNames.length)];
    return `${fn} ${ln}`;
  }

  /**
   * Generates a random realistic house/street address (max 120 chars).
   */
  static getRandomAddress(): string {
    const houseNo = Math.floor(10 + Math.random() * 890);
    const street = streets[Math.floor(Math.random() * streets.length)];
    return `${houseNo}, ${street}`;
  }

  /**
   * Generates a random caste name (2-50 chars).
   */
  static getRandomCaste(): string {
    return castes[Math.floor(Math.random() * castes.length)];
  }

  /**
   * Generates a random valid Voter ID (alphanumeric, no special characters, 10 chars).
   */
  static getRandomVoterId(): string {
    const letters = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ';
    const l1 = letters[Math.floor(Math.random() * letters.length)];
    const l2 = letters[Math.floor(Math.random() * letters.length)];
    const l3 = letters[Math.floor(Math.random() * letters.length)];
    const digits = Math.floor(1000000 + Math.random() * 8999999);
    return `${l1}${l2}${l3}${digits}`;
  }

  /**
   * Generates a random family member record (Name 3-60 chars, Adult DOB 18+).
   */
  static getRandomFamilyMember(): { fullName: string; relationship: string; gender: string; dob: string; mobile: string } {
    const fn = familyFirstNames[Math.floor(Math.random() * familyFirstNames.length)];
    const ln = lastNames[Math.floor(Math.random() * lastNames.length)];
    const birthYear = 1985 + Math.floor(Math.random() * 18); // 1985-2003 (adult >= 21)
    const birthDay = String(Math.floor(1 + Math.random() * 28)).padStart(2, '0');
    const birthMonth = String(Math.floor(1 + Math.random() * 12)).padStart(2, '0');
    const mobileDigits = Math.floor(10000000 + Math.random() * 89999999);

    return {
      fullName: `${fn} ${ln}`,
      relationship: 'Wife',
      gender: 'Female',
      dob: `${birthDay}-${birthMonth}-${birthYear}`,
      mobile: `98${mobileDigits}`,
    };
  }

  /**
   * Generates a random Ward Name (3-100 chars).
   */
  static getRandomWardName(): string {
    const wardNum = Math.floor(1 + Math.random() * 99);
    return `Ward No. ${wardNum}`;
  }

  /**
   * Generates a random Landline number (must start with 0, exactly 11 digits, numbers only).
   */
  static getRandomLandline(): string {
    const digits = Math.floor(10000000 + Math.random() * 89999999);
    return `011${digits}`; // 011 + 8 digits = 11 digits
  }

  /**
   * Generates a random WhatsApp number (10 digits starting with 5-9).
   */
  static getRandomWhatsApp(): string {
    const firstDigit = 5 + Math.floor(Math.random() * 5); // 5, 6, 7, 8, 9
    const remainingDigits = Math.floor(100000000 + Math.random() * 899999999);
    return `${firstDigit}${String(remainingDigits).slice(1)}`;
  }

  /**
   * Generates valid social media profile URLs.
   */
  static getRandomSocialUrls(username: string = 'bjp_user'): { facebook: string; instagram: string; twitter: string } {
    const randSuffix = Math.floor(100 + Math.random() * 899);
    return {
      facebook: `https://facebook.com/${username}_${randSuffix}`,
      instagram: `https://instagram.com/${username}_${randSuffix}`,
      twitter: `https://twitter.com/${username}_${randSuffix}`,
    };
  }
}
