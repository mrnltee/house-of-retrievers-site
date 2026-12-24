import test from "node:test";
import assert from "node:assert/strict";
import { emailUsage, quotaFrom } from "./emailUsage.mjs";

const at = (iso) => new Date(iso).getTime();
const row = (day, sent, day_used = null, month_used = null) => ({ day, sent, day_used, month_used });
const THURSDAY = at("2026-12-24T02:00:00Z"); // 10:00 AM in Manila

test("Resend's totals are read from its answer; anything else is null", () => {
  assert.deepEqual(quotaFrom(new Headers({ "x-resend-daily-quota": "12", "x-resend-monthly-quota": "340" })), { day: 12, month: 340 });
  assert.deepEqual(quotaFrom(new Headers({ "x-resend-daily-quota": "lots" })), { day: null, month: null });
  assert.deepEqual(quotaFrom(undefined), { day: null, month: null });
});

test("nothing counted yet: says so, with the full limits", () => {
  const u = emailUsage([], THURSDAY);
  assert.equal(u.counted, false);
  assert.deepEqual([u.day.left, u.week.left, u.month.left], [100, 400, 3000]);
});

test("today, this week and this month", () => {
  const u = emailUsage([row("2026-12-24", 10, 14, 52), row("2026-12-22", 30, 30, 38), row("2026-12-20", 8, 8, 8)], THURSDAY);
  assert.deepEqual(u.day, { used: 14, left: 86 }, "Resend's count wins when it is higher (emails sent outside the site)");
  assert.deepEqual(u.week, { used: 44, left: 386 }, "Sunday the 20th was last week; Friday to Sunday are still to come");
  assert.deepEqual(u.month, { used: 52, left: 2948 });
});

test("the day turns over at 8:00 AM in Manila", () => {
  const rows = [row("2026-12-23", 100, 100, 200)];
  const before = emailUsage(rows, at("2026-12-23T23:59:00Z"));
  assert.deepEqual([before.day.left, before.resets], [0, "8:00 AM today"]);
  const after = emailUsage(rows, at("2026-12-24T00:01:00Z"));
  assert.deepEqual([after.day.left, after.resets], [100, "8:00 AM tomorrow"]);
});

test("a nearly used month caps the day and the week, and never goes below zero", () => {
  const u = emailUsage([row("2026-12-24", 5, 5, 2980)], THURSDAY);
  assert.deepEqual([u.day.left, u.week.left, u.month.left], [20, 20, 20]);
  assert.equal(emailUsage([row("2026-12-24", 130, 130, 3100)], THURSDAY).day.left, 0);
});

test("a reading from an ended billing month no longer counts", () => {
  assert.equal(emailUsage([row("2026-11-20", 5, 5, 2990)], THURSDAY).month.left, 3000);
});

test("a paid plan sends no daily total: no limit is shown", () => {
  const u = emailUsage([row("2026-12-24", 150, null, 400), row("2026-12-23", 90, 90, 250)], THURSDAY);
  assert.equal(u.paid, true);
  assert.deepEqual([u.day.left, u.week.left, u.month.left], [null, null, null]);
  assert.deepEqual([u.day.used, u.week.used, u.month.used], [150, 240, 400]);
});

test("without Resend's totals, the site's own count is used", () => {
  const u = emailUsage([row("2026-12-24", 6), row("2026-12-01", 4)], THURSDAY);
  assert.equal(u.paid, false);
  assert.deepEqual([u.day.left, u.month.used], [94, 10]);
});
