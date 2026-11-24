const { chromium } = require('c:/Users/haren/.gemini/antigravity/scratch/Saral_Sampark_Automation/node_modules/playwright-core');
const path = require('path');
const fs = require('fs');

const TICKET_KEY = 'BJPM-1410';
const TICKET_URL = 'https://saral-tracker.atlassian.net/browse/BJPM-1410';
const TIME_SPENT = '2h';
const DESCRIPTION = `[Automation] BJP Membership QA & End-to-End Automation:
- Built and verified automated authentication using dynamic OTP retrieval via Metabase API (database: pmd-communication-staging, table: sms_logs).
- Implemented and automated profile registration (user-details) with cascading geographic selections (Uttar Pradesh -> Agra -> Agra Rural - 90), DOB datepicker calendar dialog, and required field validations.
- Automated Primary Member role onboarding, contribution popup handling, and PM congratulations confirmation modal (verifying PM ID generation).
- Completed structural and functional audit of Primary Member Dashboard (Profile completion, Unique Referral Link & Code, Membership Card Download/Share, Donations/80G, and Cancel Membership OTP modal).`;

async function logJiraWork() {
  console.log('================================================================');
  console.log(`🚀 JIRA WORKLOG AUTOMATION: ${TICKET_KEY}`);
  console.log(`URL: ${TICKET_URL}`);
  console.log(`Time Spent: ${TIME_SPENT}`);
  console.log('================================================================\n');

  const jiraProfile = 'c:/Users/haren/.gemini/antigravity/scratch/Saral_Sampark_Automation/.jira_chrome_profile';

  const browser = await chromium.launchPersistentContext(jiraProfile, {
    channel: 'chrome',
    headless: false,
    viewport: null,
    args: ['--start-maximized', '--disable-blink-features=AutomationControlled']
  });

  const page = browser.pages()[0] || await browser.newPage();
  await page.bringToFront();

  console.log(`[NAV] Navigating to ${TICKET_URL}...`);
  await page.goto(TICKET_URL, { waitUntil: 'domcontentloaded', timeout: 45000 }).catch(() => {});
  await page.waitForTimeout(4000);

  console.log('[NAV] Current Page URL:', page.url());

  // Check if login is needed
  if (page.url().includes('id.atlassian.com') || page.url().includes('login') || page.url().includes('auth')) {
    console.log('\n================================================================');
    console.log('⚠️ [USER ACTION REQUIRED] Atlassian Login Screen Detected!');
    console.log('Please log in (or select your Google/Atlassian account) in the Chrome window.');
    console.log(`The script will detect when you land on ${TICKET_KEY} and log the ${TIME_SPENT} work automatically.`);
    console.log('================================================================\n');

    for (let i = 0; i < 60; i++) {
      await page.waitForTimeout(2000);
      if (page.url().includes(`browse/${TICKET_KEY}`)) {
        console.log(`🎉 Login detected! Now on ${TICKET_KEY}.`);
        break;
      }
    }
  }

  // Ensure on ticket page
  if (!page.url().includes(`browse/${TICKET_KEY}`)) {
    await page.goto(TICKET_URL, { waitUntil: 'domcontentloaded' }).catch(() => {});
    await page.waitForTimeout(4000);
  }

  console.log('[JIRA] Ticket page loaded:', await page.title());
  await page.waitForTimeout(2000);

  // Trigger Log Work modal
  console.log('[JIRA] Opening "Log work" dialog (pressing "w")...');
  await page.keyboard.press('w');
  await page.waitForTimeout(2500);

  let modal = page.locator('[role="dialog"]:has-text("Log work"), div:has-text("Time spent")').last();
  let isModalVisible = await modal.isVisible({ timeout: 3000 }).catch(() => false);

  if (!isModalVisible) {
    console.log('[JIRA] Shortcut "w" did not open modal, looking for "Log work" button on page...');
    const logWorkBtn = page.locator('button:has-text("Log work"), [aria-label*="Log work" i], span:has-text("Log work")').first();
    if (await logWorkBtn.isVisible({ timeout: 2000 }).catch(() => false)) {
      await logWorkBtn.click();
      await page.waitForTimeout(2000);
    } else {
      const moreBtn = page.locator('button[aria-label="More actions"], button:has-text("...")').first();
      if (await moreBtn.isVisible({ timeout: 2000 }).catch(() => false)) {
        await moreBtn.click();
        await page.waitForTimeout(1000);
        const logItem = page.locator('[role="menuitem"]:has-text("Log work")').first();
        if (await logItem.isVisible({ timeout: 2000 }).catch(() => false)) {
          await logItem.click();
          await page.waitForTimeout(2000);
        }
      }
    }
  }

  // Fill Time spent
  console.log('[JIRA] Locating "Time spent" input...');
  const timeInput = page.locator('input[name="timeSpent"], input[id*="timeSpent" i], input[placeholder*="2w 4d 6h" i], input[aria-label*="Time spent" i]').first();
  await timeInput.waitFor({ state: 'visible', timeout: 10000 });
  await timeInput.click();
  await timeInput.fill(TIME_SPENT);
  console.log(`[JIRA] Filled Time spent: ${TIME_SPENT}`);
  await page.waitForTimeout(800);

  // Fill Description
  console.log('[JIRA] Locating Description / Comment input...');
  const descArea = page.locator('textarea[name="comment"], textarea[id*="comment" i], .ak-editor-content-area, div[contenteditable="true"]').first();
  if (await descArea.isVisible({ timeout: 5000 }).catch(() => false)) {
    await descArea.click();
    await page.keyboard.insertText(DESCRIPTION);
    console.log('[JIRA] Inserted Description.');
    await page.waitForTimeout(1000);
  } else {
    const fallbackTextarea = page.locator('textarea').first();
    if (await fallbackTextarea.isVisible()) {
      await fallbackTextarea.fill(DESCRIPTION);
    }
  }

  // Screenshot before save
  const screenshotsDir = 'C:/Users/haren/.gemini/antigravity/scratch/BJP_Membership_Automation/screenshots';
  if (!fs.existsSync(screenshotsDir)) fs.mkdirSync(screenshotsDir, { recursive: true });
  await page.screenshot({ path: path.join(screenshotsDir, 'Jira_BJPM1410_Worklog_Ready.png') });

  // Save / Log button
  console.log('[JIRA] Clicking Save button...');
  const submitBtn = page.locator('button[type="submit"]:has-text("Save"), button:has-text("Save"), button:has-text("Log"), button:has-text("Log work")').last();
  await submitBtn.click();
  await page.waitForTimeout(4000);

  await page.screenshot({ path: path.join(screenshotsDir, 'Jira_BJPM1410_Worklog_Saved.png') });
  console.log(`✅ [SUCCESS] Worklog logged successfully on ${TICKET_KEY}!`);

  await page.waitForTimeout(3000);
  await browser.close();
}

logJiraWork().catch(err => {
  console.error('❌ [ERROR]', err);
});
