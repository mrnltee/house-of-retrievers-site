import test from "node:test";
import assert from "node:assert/strict";
import { holidayHere, holidayLook, snowHere } from "./holiday.mjs";

const at = (iso) => Date.parse(iso);

test("Christmas, then New Year from 31 Dec, then off after Epiphany, all in Manila time", () => {
  assert.equal(holidayLook(at("2026-12-24T12:00:00+08:00")), "christmas");
  assert.equal(holidayLook(at("2026-12-30T23:59:59+08:00")), "christmas");
  assert.equal(holidayLook(at("2026-12-31T00:00:00+08:00")), "newyear");
  assert.equal(holidayLook(at("2027-01-06T23:59:59+08:00")), "newyear");
  assert.equal(holidayLook(at("2027-01-07T00:00:00+08:00")), null);
  assert.equal(holidayLook(at("2027-12-24T12:00:00+08:00")), null);
});

test("?holiday= previews a look or switches it off; anything else is ignored", () => {
  const now = at("2026-12-24T12:00:00+08:00");
  assert.equal(holidayLook(now, "newyear"), "newyear");
  assert.equal(holidayLook(now, "off"), null);
  assert.equal(holidayLook(now, "halloween"), "christmas");
  assert.equal(holidayLook(at("2027-03-01T00:00:00+08:00"), "christmas"), "christmas");
});

test("the admin has no theme, and nothing falls over a check-in pass", () => {
  assert.equal(holidayHere("admin.houseofretrieversph.org", "/"), false);
  assert.equal(holidayHere("localhost", "/admin/events"), false);
  assert.equal(holidayHere("www.houseofretrieversph.org", "/"), true);
  assert.equal(holidayHere("events.houseofretrieversph.org", "/administrators-day"), true);
  assert.equal(snowHere("/r/ABC123"), false);
  assert.equal(snowHere("/events/r/ABC123"), false);
  assert.equal(snowHere("/events/run-with-us"), true);
});
