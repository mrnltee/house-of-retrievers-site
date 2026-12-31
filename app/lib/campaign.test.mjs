import test from "node:test";
import assert from "node:assert/strict";
import { NEW_YEAR, PROMISES_UNTIL, dressLogo, promisesOn } from "./campaign.mjs";

test("the promises campaign ends at the end of January 2027 in Manila", () => {
  assert.equal(promisesOn(Date.parse("2026-12-31T06:00:00+08:00")), true);
  assert.equal(promisesOn(Date.parse("2027-01-31T23:59:59+08:00")), true);
  assert.equal(promisesOn(Date.parse("2027-02-01T00:00:00+08:00")), false);
});

/** Opens a page at `when` with the logo script, printed and run the way app/layout.jsx does, and moves its clock along. */
function openPage(t, when, { search = "", still = false } = {}) {
  t.mock.timers.enable({ apis: ["Date", "setTimeout"], now: Date.parse(when) });
  const page = { dataset: {} };
  let rang = 0;
  let morphed = 0;
  new Function("document", "location", "matchMedia", "requestAnimationFrame", "dispatchEvent", "Event", `(${dressLogo})(${NEW_YEAR},${PROMISES_UNTIL})`)(
    { documentElement: page, querySelectorAll: () => [{ beginElement: () => { morphed += 1; } }] }, { search }, () => ({ matches: still }), (then) => then(), () => { rang += 1; }, class {},
  );
  return { page, rang: () => rang, morphed: () => morphed, wait: (ms) => t.mock.timers.tick(ms) };
}

test("the Labrador wears 26 until midnight in Manila, then an open page turns it into 27, once", (t) => {
  const { page, rang, wait } = openPage(t, "2026-12-31T23:59:50+08:00");
  assert.deepEqual(page.dataset, { newYear: "26" });
  for (let i = 0; i < 20; i += 1) wait(500);
  assert.equal(page.dataset.newYear, "26");
  for (let i = 0; i < 4; i += 1) wait(500);
  assert.deepEqual([page.dataset, rang()], [{ newYear: "27", yearTurned: "" }, 1]);
  for (let i = 0; i < 20; i += 1) wait(500);
  assert.equal(rang(), 1);
});

test("on New Year's Day every page opens with the change, and from 2 January it is simply 27", (t) => {
  const day = openPage(t, "2027-01-01T20:00:00+08:00");
  assert.equal(day.page.dataset.newYear, "26");
  day.wait(1500);
  assert.deepEqual([day.page.dataset, day.rang(), day.morphed()], [{ newYear: "27", yearTurned: "" }, 1, 1]);
  t.mock.timers.reset();
  const after = openPage(t, "2027-01-02T00:00:00+08:00");
  after.wait(5000);
  assert.deepEqual([after.page.dataset, after.rang()], [{ newYear: "27" }, 0]);
});

test("the headbands come off after January, and ?campaign=newyear plays the change on any day, without the morph under reduced motion", (t) => {
  assert.deepEqual(openPage(t, "2027-02-01T00:00:00+08:00").page.dataset, {});
  t.mock.timers.reset();
  const asked = openPage(t, "2026-12-31T17:00:00+08:00", { search: "?campaign=newyear", still: true });
  asked.wait(1500);
  assert.deepEqual([asked.page.dataset, asked.rang(), asked.morphed()], [{ newYear: "27", yearTurned: "" }, 1, 0]);
});
