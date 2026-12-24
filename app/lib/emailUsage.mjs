/**
 * How many emails HoR can still send (owner, 24 Dec 2026). Resend counts every address, copies included, and
 * reports its own totals with each answer: x-resend-daily-quota (free plan only) and x-resend-monthly-quota.
 * Its day is a UTC day, so it resets at 8:00 AM in Manila; its month starts on the billing day. It has no weekly
 * limit: the week here (Monday to Sunday) is what the daily and monthly limits still allow.
 * https://resend.com/docs/api-reference/rate-limit
 */
// shortcut: the free plan's limits; a paid plan's monthly number isn't in Resend's answers, so it shows as used only.
export const EMAIL_LIMITS = { day: 100, month: 3000 };

const DAY_MS = 86_400_000;
const utcDay = (time) => new Date(time).toISOString().slice(0, 10);

/** Resend's own totals from one answer: { day, month }, null where it sent none. */
export function quotaFrom(headers) {
  const read = (name) => { const value = headers?.get?.(name); return value && /^\d+$/.test(value.trim()) ? Number(value) : null; };
  return { day: read("x-resend-daily-quota"), month: read("x-resend-monthly-quota") };
}

/**
 * `rows` from email_usage, newest first. `counted` is false until the first email is counted; `left` is null
 * where the plan has no limit we know of.
 */
export function emailUsage(rows, now = Date.now()) {
  const today = utcDay(now);
  const usedOn = (row) => Math.max(row.sent, row.day_used ?? 0);
  const latest = rows.find((r) => r.month_used != null);
  const paid = Boolean(latest) && latest === rows[0] && latest.day_used == null;

  const weekStart = utcDay(new Date(today).getTime() - ((new Date(today).getUTCDay() + 6) % 7) * DAY_MS);
  const daysAfterToday = 6 - (new Date(today) - new Date(weekStart)) / DAY_MS;
  const dayUsed = rows.filter((r) => r.day === today).reduce((n, r) => n + usedOn(r), 0);
  const weekUsed = rows.filter((r) => r.day >= weekStart).reduce((n, r) => n + usedOn(r), 0);
  // A reading over a month old is from a billing month that has ended.
  const fresh = latest && new Date(today) - new Date(latest.day) <= 31 * DAY_MS;
  const monthUsed = latest ? (fresh ? latest.month_used : 0) : rows.filter((r) => r.day.slice(0, 7) === today.slice(0, 7)).reduce((n, r) => n + usedOn(r), 0);

  const monthLeft = paid ? null : Math.max(0, EMAIL_LIMITS.month - monthUsed);
  const dayLeft = paid ? null : Math.min(Math.max(0, EMAIL_LIMITS.day - dayUsed), monthLeft);
  const weekLeft = paid ? null : Math.min(dayLeft + daysAfterToday * EMAIL_LIMITS.day, monthLeft);
  return {
    counted: rows.length > 0,
    paid,
    // Manila is 8 hours ahead: from midnight to 8:00 AM there, the reset is still to come the same morning.
    resets: new Date(now + 8 * 3_600_000).getUTCHours() < 8 ? "8:00 AM today" : "8:00 AM tomorrow",
    day: { used: dayUsed, left: dayLeft },
    week: { used: weekUsed, left: weekLeft },
    month: { used: monthUsed, left: monthLeft },
  };
}
