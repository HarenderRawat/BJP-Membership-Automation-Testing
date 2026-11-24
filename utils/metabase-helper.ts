import { envConfig } from '../config/environment.config';

export interface SmsLogRecord {
  smsText: string;
  updatedAt: string;
}

export class MetabaseHelper {
  private sessionToken: string | null = null;

  /**
   * Retrieves or creates a valid Metabase API session token.
   */
  async getSessionToken(): Promise<string> {
    if (this.sessionToken) return this.sessionToken;

    const response = await fetch(`${envConfig.metabase.url}/api/session`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        username: envConfig.metabase.username,
        password: envConfig.metabase.password,
      }),
    });

    if (!response.ok) {
      const errText = await response.text();
      throw new Error(`[MetabaseHelper] Login failed with status ${response.status}: ${errText}`);
    }

    const data = await response.json();
    this.sessionToken = data.id;
    return this.sessionToken as string;
  }

  /**
   * Executes a native SQL query against Metabase.
   */
  async executeQuery(query: string, dbId?: number): Promise<any[][]> {
    const token = await this.getSessionToken();

    const response = await fetch(`${envConfig.metabase.url}/api/dataset`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'X-Metabase-Session': token,
      },
      body: JSON.stringify({
        database: dbId || envConfig.metabase.databaseId,
        type: 'native',
        native: { query },
      }),
    });

    if (!response.ok) {
      const errText = await response.text();
      throw new Error(`[MetabaseHelper] Query execution failed (${response.status}): ${errText}`);
    }

    const json = await response.json();
    return json.data?.rows || [];
  }

  /**
   * Executes a native SQL query and returns rows with column metadata.
   */
  async executeQueryWithCols(query: string, dbId?: number): Promise<{ rows: any[][]; cols: string[] }> {
    const token = await this.getSessionToken();

    const response = await fetch(`${envConfig.metabase.url}/api/dataset`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'X-Metabase-Session': token,
      },
      body: JSON.stringify({
        database: dbId || envConfig.metabase.databaseId,
        type: 'native',
        native: { query },
      }),
    });

    if (!response.ok) {
      const errText = await response.text();
      throw new Error(`[MetabaseHelper] Query execution failed (${response.status}): ${errText}`);
    }

    const json = await response.json();
    const cols = (json.data?.cols || []).map((c: any) => c.name);
    return { rows: json.data?.rows || [], cols };
  }

  /**
   * Fetches latest SMS log entry for a specific phone number.
   */
  async getLatestSmsLog(phone: string): Promise<SmsLogRecord | null> {
    const query = `select sms_text, updated_at from sms_logs where phone='${phone}' order by updated_at desc limit 1;`;
    const rows = await this.executeQuery(query);

    if (rows.length === 0) return null;

    const [smsText, updatedAt] = rows[0];
    return {
      smsText: String(smsText),
      updatedAt: String(updatedAt),
    };
  }
}

export const metabaseHelper = new MetabaseHelper();
