import test from "node:test";
import assert from "node:assert/strict";
import { promisesOn } from "./campaign.mjs";

test("the promises campaign ends at the end of January 2027 in Manila", () => {
  assert.equal(promisesOn(Date.parse("2026-12-31T06:00:00+08:00")), true);
  assert.equal(promisesOn(Date.parse("2027-01-31T23:59:59+08:00")), true);
  assert.equal(promisesOn(Date.parse("2027-02-01T00:00:00+08:00")), false);
});
