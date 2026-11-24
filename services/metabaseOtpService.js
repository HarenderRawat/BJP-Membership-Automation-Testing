const config = require('../config/config');

class MetabaseOtpService {
  constructor() {
    this.sessionToken = null;
  }

  async getSessionToken() {
    if (this.sessionToken) return this.sessionToken;

    const res = await fetch(`${config.metabase.url}/api/session`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        username: config.metabase.username,
        password: config.metabase.password
      })
    });

    if (!res.ok) {
      const err = await res.text();
      throw new Error(`Failed to log in to Metabase: ${res.status} ${err}`);
    }

    const data = await res.json();
    this.sessionToken = data.id;
    return this.sessionToken;
  }

  /**
   * Fetches latest OTP for the given phone number.
   * If sentAfterTimestamp is provided, only accepts SMS created or updated after that time.
   */
  async fetchOtp(phone, sentAfterTimestamp = 0, maxRetries = 15, delayMs = 2000) {
    const token = await this.getSessionToken();
    const query = `select sms_text, updated_at from sms_logs where phone='${phone}' order by updated_at desc limit 1;`;

    console.log(`[OTP Service] Polling OTP for phone: ${phone} (max ${maxRetries} attempts)...`);

    for (let attempt = 1; attempt <= maxRetries; attempt++) {
      try {
        const res = await fetch(`${config.metabase.url}/api/dataset`, {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            'X-Metabase-Session': token
          },
          body: JSON.stringify({
            database: config.metabase.databaseId,
            type: 'native',
            native: { query }
          })
        });

        if (res.ok) {
          const json = await res.json();
          const rows = json.data?.rows || [];

          if (rows.length > 0) {
            const [smsText, updatedAt] = rows[0];
            const msgTime = new Date(updatedAt).getTime();

            // If we have a timestamp threshold, verify message is fresh
            if (!sentAfterTimestamp || msgTime >= sentAfterTimestamp - 10000) {
              // Extract 6-digit OTP
              const match = smsText.match(/(?:verification is:\s*|OTP\s*(?:is)?\s*:?\s*)(\d{4,6})/i) || smsText.match(/\b\d{6}\b/);
              if (match) {
                const otp = match[1] || match[0];
                console.log(`[OTP Service] ✓ Successfully extracted OTP: ${otp} (from: "${smsText}")`);
                return otp;
              }
            } else {
              console.log(`[OTP Service] Attempt ${attempt}: Latest SMS timestamp (${updatedAt}) is older than request time.`);
            }
          } else {
            console.log(`[OTP Service] Attempt ${attempt}: No SMS rows found yet.`);
          }
        } else {
          console.warn(`[OTP Service] Attempt ${attempt}: Query HTTP status ${res.status}`);
        }
      } catch (err) {
        console.warn(`[OTP Service] Attempt ${attempt} failed with error: ${err.message}`);
      }

      if (attempt < maxRetries) {
        await new Promise(r => setTimeout(r, delayMs));
      }
    }

    throw new Error(`Failed to retrieve OTP for phone ${phone} after ${maxRetries} attempts.`);
  }
}

module.exports = new MetabaseOtpService();
