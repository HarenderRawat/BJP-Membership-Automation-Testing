import { defineConfig } from '@playwright/test';
import { envConfig } from './config/environment.config';

export default defineConfig({
  testDir: './tests',
  timeout: 600000,
  expect: {
    timeout: 10000,
  },
  fullyParallel: false,
  workers: 1, // Single worker prevents OTP race conditions on Metabase
  retries: 0,
  reporter: [
    ['list'],
    ['html', { outputFolder: 'reports/html-report', open: 'never' }],
    ['json', { outputFile: 'reports/test-results.json' }],
  ],
  use: {
    baseURL: envConfig.baseUrl,
    headless: false,
    channel: 'chrome',
    viewport: null,
    launchOptions: {
      args: [
        '--start-maximized',
        '--disable-blink-features=AutomationControlled',
        '--no-default-browser-check',
        '--window-position=0,0',
      ],
      slowMo: 200,
    },
    actionTimeout: 15000,
    navigationTimeout: envConfig.browser.navigationTimeout,
    screenshot: 'only-on-failure',
    video: 'off',
    trace: 'off',
  },
  projects: [
    {
      name: 'user-journeys',
      testDir: './tests/e2e-user-journeys',
    },
    {
      name: 'admin-journeys',
      testDir: './tests/e2e-admin-journeys',
      dependencies: ['user-journeys'],
    },
  ],
  outputDir: 'reports/test-artifacts',
});
