# BJP Membership Portal – Enterprise QA Automation Framework

An enterprise-grade, scalable, and reusable QA Automation Framework for the **BJP Membership Portal** (`https://pmdrive-stage.bjp.org/`) built with **Playwright**, **TypeScript**, **Page Object Model (POM)**, and **Playwright Fixtures**.

---

## 🏛 Framework Architecture

```
bjp-membership-automation/
├── config/
│   ├── environment.config.ts      # Multi-environment URLs, timeouts, Metabase credentials
│   └── test-data.config.ts        # Modular test datasets, geography mappings, phone pools
│
├── pages/
│   ├── BasePage.ts                # Foundational POM with dropdowns, navigation, screenshots
│   ├── LoginPage.ts               # Mobile number entry, OTP filling, terms agreement
│   ├── OnboardingPage.ts          # Geography cascade (State -> District -> AC), Personal details
│   ├── RoleSelectionPage.ts       # Role selection (PM, Volunteer with Mode/Hours, Donor)
│   ├── PrimaryMemberPage.ts       # PM Dashboard metrics, digital card, expiry countdown
│   ├── ReferMemberPage.ts         # Referral list, Own AC vs All tabs, CSV export, data masking
│   ├── PersonalDetailsPage.ts     # 3-update limits for Name & DOB, disabled mobile/referral
│   ├── FamilyDetailsPage.ts       # Family table, Add Member modal
│   ├── ContactDetailsPage.ts      # Cascading AC -> disabled PC autofill, Karyakarta structure
│   ├── SocialDetailsPage.ts       # WhatsApp & social handles, Return to Home navigation
│   └── CancelMembershipModal.ts   # Cancellation modal, reason, dynamic OTP verification
│
├── fixtures/
│   └── auth.fixture.ts            # Custom Playwright fixtures (authenticatedPmPage, page objects)
│
├── tests/
│   ├── authentication/
│   │   └── 01_auth_refactored.spec.ts          # Dynamic OTP login & registration E2E
│   ├── dashboard/
│   │   └── 01_pm_dashboard.spec.ts             # PM Dashboard metrics, digital card, expiry
│   ├── referral/
│   │   └── 01_refer_member.spec.ts             # Refer Member tabs, counts, data masking
│   ├── profile-management/
│   │   └── 01_profile_management.spec.ts       # 4 profile tabs, update limits, cascading AC->PC
│   ├── role-permissions/
│   │   └── 01_role_onboarding_and_rbac.spec.ts # Volunteer mode & hours, Donor landing, RBAC
│   └── membership-cancellation/
│       └── 01_membership_cancellation.spec.ts  # Cancellation modal, OTP polling, resend timer
│
├── utils/
│   ├── phone-manager.ts           # Dynamic fresh number allocator (checks DB 44 pm_users & primary_members)
│   ├── metabase-helper.ts         # Metabase session token & native SQL query execution
│   ├── otp-helper.ts              # Dynamic OTP polling with timestamp buffer validation
│   ├── common-helper.ts           # Expiry formula (vs 02-Sep-2030) & masking utilities
│   └── assertion-helper.ts       # Strict regex assertions for masked mobile & IDs
│
├── reports/
│   ├── html-report/               # Interactive Playwright HTML Report
│   └── test-results.json          # Machine-readable test execution output
│
├── screenshots/                   # Milestone evidence captures
├── playwright.config.ts           # Execution engine configuration (single-worker, headed Chrome)
├── package.json                   # Modular npm scripts with test tags
└── tsconfig.json                  # Strict TypeScript compiler options with path aliases
```

---

## 📱 Dynamic Database Phone Allocation (`PhoneManager`)

To guarantee that registration/onboarding tests never collide or get stuck with existing numbers:

- **Database**: `pm-drive-staging` (Database ID: `44`)
- **Tables Checked**:
  - `pm_users` (`phone_number` column)
  - `primary_members` (`phone_number` column)
- **Automatic Allocation Loop**:
  Before any onboarding or role test enters a phone number into the portal, `PhoneManager.getFreshPhoneNumber()` performs a live database check:
  ```sql
  SELECT
    (SELECT COUNT(*) FROM pm_users WHERE phone_number = '<candidate>') as pm_cnt,
    (SELECT COUNT(*) FROM primary_members WHERE phone_number = '<candidate>') as prm_cnt;
  ```
  - If both counts are `0`, the number is **guaranteed fresh and unregistered**.
  - If either count $\ge 1$, the candidate is skipped and the next sequential number is evaluated.
  - This ensures every single execution runs on a clean, unregistered user without manual data management.

---

## 🔐 Dynamic Metabase OTP Integration

The framework connects directly to the **Metabase Communication Backend** (`https://metabase.ccdms.in/`) to fetch real-time OTPs without human intervention:

- **Database**: `pmd-communication-staging` (Database ID: `54`)
- **Table**: `sms_logs`
- **Native SQL Query**:
  ```sql
  SELECT sms_text
  FROM sms_logs
  WHERE phone = '<phone>'
  ORDER BY updated_at DESC
  LIMIT 1;
  ```
- **Freshness Buffer**: Validates that `sms_logs.updated_at` $\ge$ the exact millisecond when "Send OTP" was clicked (with a 10s clock skew buffer) to prevent stale OTP reuse.

---

## 🎯 Scope Boundaries & Business Rules

1. **Role Landing Pages**:
   - **Primary Member (PM)** $\rightarrow$ Lands directly on Dashboard (`/en/dashboard/myprofile`).
   - **Volunteer** $\rightarrow$ Lands directly on Update Profile (`/en/dashboard/update-profile`).
   - **Donor** $\rightarrow$ Lands directly on Donation Page (`/en/home/make-donation`).
2. **Volunteer Role Requirements**:
   - **Contribution Mode**: Choice of `Online` or `Offline`.
   - **Weekly Hours Commitment**: Minimum `3 hours`, Maximum `40 hours` (`min="3" max="40"`).
   - Can upgrade to PM via the "To become a Primary Member" banner on Profile.
3. **Primary Member Dashboard**:
   - **Digital Card**: Displays Name, State, QR code, and Masked Membership ID (`70****XXXX`).
   - **Expiry Countdown**: Dynamically calculated as:
     $$\text{Remaining Days} = \left\lfloor \frac{\text{2030-09-02} - \text{Current Date}}{86,400,000 \text{ ms}} \right\rfloor$$
   - **Unique Referral Link**: `https://narendramodi.in/bjpsadasyata2024/<CODE>`.
4. **Profile Management (4 Tabs)**:
   - **Personal Details**: Strict **3-update limit** for `Name` and `Date of Birth` (`(X Updates left)`). Mobile Number and Referral fields are strictly disabled.
   - **Family Details**: `Add member` popup with gender chips, relationship dropdown, DOB calendar, and family table with inline edit/delete.
   - **Contact Details**: Cascading geography (`State` $\rightarrow$ `District` $\rightarrow$ `AC`). Selecting AC automatically maps and disables `Parliamentary Constituency (PC)` (e.g. `Agra Rural - 90` $\rightarrow$ `19 - Fatehpur Sikri`).
   - **Social Details**: WhatsApp number, Facebook, Instagram, Twitter profile links, and `Go to Home` action.
5. **Refer Member (RBAC)**:
   - Visible **only** to Primary Members; strictly hidden for Volunteer and Donor roles.
   - Separate tabs for `Own Assembly Constituency` and `All`.
   - Data masking enforced for Mobile Number (`50******12`) and Membership ID (`71******39`).
6. **Membership Cancellation**:
   - Triggered via modal popup on PM Dashboard (no full page redirect).
   - Captures Reason textarea and confirmation mobile number.
   - Generates cancellation OTP verified dynamically via Metabase.
   - Admin Panel URL identified at `https://pmdrive-stage.bjp.org/admin/login`.
7. **Strict Donation Exclusion**:
   - **ZERO** interaction with payment forms, gateways, or transaction submissions. Only non-transactional landings are verified.

---

## 🚀 Execution Guide

### Prerequisites
- Node.js (v18+)
- Google Chrome browser installed locally

### Running Tests

```bash
# Run complete test suite (all modules)
npm test

# Run tests in headed Chrome (visible UI)
npm run test:headed

# Run specific modules by tag
npm run test:auth          # Stage 1: Authentication & Onboarding
npm run test:dashboard     # Stage 3: PM Dashboard & Digital Card
npm run test:referral      # Stage 3: Refer Member & Data Masking
npm run test:profile       # Stage 4: 4 Profile Tabs & Update Limits
npm run test:roles         # Stage 5: Volunteer & Donor RBAC
npm run test:cancellation  # Stage 6: Membership Cancellation Modal & OTP
npm run test:regression    # Complete master regression suite

# View interactive Playwright HTML report
npm run report
```
