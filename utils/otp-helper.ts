import { metabaseHelper } from './metabase-helper';
import { envConfig } from '../config/environment.config';

export class OTPHelper {
  /**
   * Polls Metabase for a fresh OTP sent to the specified phone number.
   *
   * @param phone - 10-digit mobile number
   * @param sentAfterTimestamp - Epoch millisecond timestamp when 'Send OTP' was clicked
   * @param maxAttempts - Maximum polling iterations
   * @param intervalMs - Delay between polling attempts
   */
  async getLatestOtp(
    phone: string,
    sentAfterTimestamp: number = 0,
    maxAttempts: number = envConfig.metabase.otpMaxRetries,
    intervalMs: number = envConfig.metabase.otpPollingIntervalMs
  ): Promise<string> {
    console.log(`[OTPHelper] Polling dynamic OTP for phone: ${phone} (Max attempts: ${maxAttempts})...`);

    for (let attempt = 1; attempt <= maxAttempts; attempt++) {
      try {
        const smsRecord = await metabaseHelper.getLatestSmsLog(phone);

        if (smsRecord) {
          const logTime = new Date(smsRecord.updatedAt).getTime();

          // Ensure the message arrived after the request was triggered (with 10s buffer)
          if (!sentAfterTimestamp || logTime >= sentAfterTimestamp - 10000) {
            // Regex to extract 6-digit OTP
            const match =
              smsRecord.smsText.match(/(?:verification is:\s*|OTP\s*(?:is)?\s*:?\s*)(\d{4,6})/i) ||
              smsRecord.smsText.match(/\b\d{6}\b/);

            if (match) {
              const otp = match[1] || match[0];
              console.log(`[OTPHelper] ✓ Successfully retrieved fresh OTP [${otp}] on attempt ${attempt}`);
              return otp;
            }
          } else {
            console.log(`[OTPHelper] Attempt ${attempt}: Latest SMS timestamp (${smsRecord.updatedAt}) is older than trigger.`);
          }
        } else {
          console.log(`[OTPHelper] Attempt ${attempt}: No SMS log found for ${phone} yet.`);
        }
      } catch (err: any) {
        console.warn(`[OTPHelper] Attempt ${attempt} encountered error: ${err.message}`);
      }

      if (attempt < maxAttempts) {
        await new Promise((resolve) => setTimeout(resolve, intervalMs));
      }
    }

    throw new Error(`[OTPHelper] Failed to retrieve fresh OTP for ${phone} after ${maxAttempts} attempts.`);
  }

  /**
   * Static convenience method to retrieve fresh OTP.
   */
  static async getFreshOtp(phone: string, sentAfterTimestamp: number = 0, maxAttempts: number = 15): Promise<string> {
    return new OTPHelper().getLatestOtp(phone, sentAfterTimestamp, maxAttempts);
  }
}

export const otpHelper = new OTPHelper();
