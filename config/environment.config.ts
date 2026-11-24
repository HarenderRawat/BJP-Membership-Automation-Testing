import * as dotenv from 'dotenv';
import * as path from 'path';

dotenv.config({ path: path.resolve(__dirname, '../.env') });

export interface EnvironmentConfig {
  baseUrl: string;
  adminUrl: string;
  standardEmail: string;
  browser: {
    headless: boolean;
    slowMo: number;
    channel: string;
    defaultTimeout: number;
    navigationTimeout: number;
  };
  metabase: {
    url: string;
    username: string;
    password: string;
    databaseId: number;
    driveDatabaseId: number;
    otpMaxRetries: number;
    otpPollingIntervalMs: number;
  };
  paths: {
    reportsDir: string;
    screenshotsDir: string;
  };
}

export const envConfig: EnvironmentConfig = {
  baseUrl: process.env.BASE_URL || 'https://pmdrive-stage.bjp.org/',
  adminUrl: process.env.ADMIN_URL || 'https://pmdrive-stage.bjp.org/admin',
  standardEmail: process.env.STANDARD_EMAIL || 'harender.rawat@jarvis.consulting',
  browser: {
    headless: process.env.HEADLESS === 'true',
    slowMo: process.env.SLOW_MO ? parseInt(process.env.SLOW_MO, 10) : 100,
    channel: 'chrome',
    defaultTimeout: 30000,
    navigationTimeout: 45000,
  },
  metabase: {
    url: process.env.METABASE_URL || 'https://metabase.ccdms.in',
    username: process.env.METABASE_USERNAME || 'harender.rawat@jarvis.consulting',
    password: process.env.METABASE_PASSWORD || 'HarenderRawat@2026',
    databaseId: process.env.METABASE_DB_ID ? parseInt(process.env.METABASE_DB_ID, 10) : 54,
    driveDatabaseId: process.env.METABASE_DRIVE_DB_ID ? parseInt(process.env.METABASE_DRIVE_DB_ID, 10) : 44,
    otpMaxRetries: 15,
    otpPollingIntervalMs: 2000,
  },
  paths: {
    reportsDir: path.resolve(__dirname, '../reports'),
    screenshotsDir: path.resolve(__dirname, '../screenshots'),
  }
};
