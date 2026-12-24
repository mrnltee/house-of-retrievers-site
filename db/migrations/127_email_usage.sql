-- Emails sent per day, for the email limit counter in the admin (owner, 24 Dec 2026). `day` is Resend's day (UTC,
-- so it starts at 8:00 AM in Manila). `sent` counts every address this site emailed, copies included; `day_used`
-- and `month_used` are Resend's own counts from its last answer that day (day_used stays NULL on a paid plan,
-- which has no daily limit).
CREATE TABLE IF NOT EXISTS email_usage (
  day date PRIMARY KEY,
  sent integer NOT NULL DEFAULT 0,
  day_used integer,
  month_used integer,
  updated_at timestamptz NOT NULL DEFAULT now()
);
