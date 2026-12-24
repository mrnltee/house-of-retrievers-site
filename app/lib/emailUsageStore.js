import { hasDatabase, sql } from "./db";
import { emailUsage, quotaFrom } from "./emailUsage.mjs";

/** Counts one answer from Resend: `addresses` emailed (0 when refused) and Resend's own totals. Never stops a send. */
export async function recordUsage(response, addresses) {
  const quota = quotaFrom(response?.headers);
  if (!hasDatabase() || (!addresses && quota.day == null && quota.month == null)) return;
  try {
    await sql(
      `INSERT INTO email_usage (day, sent, day_used, month_used) VALUES ((now() AT TIME ZONE 'UTC')::date, $1, $2, $3)
       ON CONFLICT (day) DO UPDATE SET sent = email_usage.sent + EXCLUDED.sent, day_used = GREATEST(email_usage.day_used, EXCLUDED.day_used),
         month_used = COALESCE(EXCLUDED.month_used, email_usage.month_used), updated_at = now()`,
      [addresses, quota.day, quota.month],
    );
  } catch (error) {
    console.warn("email usage not counted", error?.message);
  }
}

/** What EmailLimit shows, or null when it can't be read. */
export async function loadEmailUsage() {
  try {
    return emailUsage(await sql("SELECT day, sent, day_used, month_used FROM email_usage WHERE day > (now() AT TIME ZONE 'UTC')::date - 62 ORDER BY day DESC"));
  } catch (error) {
    console.warn("email usage not read", error?.message);
    return null;
  }
}
