"use client";

import { useState } from "react";
import { EMAIL_LIMITS } from "../../lib/emailUsage.mjs";

const VIEWS = [["day", "Today"], ["week", "This week"], ["month", "This month"]];
const n = (value) => value.toLocaleString("en-PH");
const emails = (value) => `${n(value)} email${value === 1 ? "" : "s"}`;

/** How many emails can still be sent, by day, week or month (loadEmailUsage). `copied`: HoR's inbox is copied on each. */
export default function EmailLimit({ usage, copied = false }) {
  const [view, setView] = useState("day");
  if (!usage) return null;
  const { used, left } = usage[view];
  const until = { day: `until ${usage.resets}`, week: "until Monday, 8:00 AM", month: "in Resend's month, which starts on your billing day" }[view];
  const detail = !usage.counted ? "Nothing counted yet. The count starts with the next email the site sends."
    : left === null ? `${emails(used)} sent. Your Resend plan has no daily limit; its monthly limit is on Resend's Usage page.`
      : { day: `${n(used)} of ${EMAIL_LIMITS.day} used.`, week: `${n(used)} used since Monday. Resend has no weekly limit; this is ${EMAIL_LIMITS.day} a day.`, month: `${n(used)} of ${n(EMAIL_LIMITS.month)} used.` }[view];
  return (
    <section className="card email-limit" aria-label="Email limit">
      <div aria-live="polite">
        <p><strong className="email-limit-left">{left === null ? "No daily limit" : usage.counted ? `${emails(left)} left` : `Up to ${emails(left)}`}</strong>{left !== null && <span className="small"> {until}</span>}</p>
        {left !== null && <span className="reg-meter" aria-hidden="true"><span style={{ width: `${Math.min(100, (used / Math.max(1, used + left)) * 100)}%` }} /></span>}
        <p className="small muted">{detail}{copied && usage.counted && left > 1 ? ` Enough for about ${left < 4 ? "1 person" : `${n(Math.floor(left / 2))} people`}, because HoR's copy of each email counts too.` : ""}</p>
      </div>
      <div className="seg" role="group" aria-label="Show the limit for">
        {VIEWS.map(([key, label]) => <button key={key} type="button" data-confirm="not-needed-read-only" aria-pressed={view === key} onClick={() => setView(key)}>{label}</button>)}
      </div>
    </section>
  );
}
