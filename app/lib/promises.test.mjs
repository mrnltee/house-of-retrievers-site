import test from "node:test";
import assert from "node:assert/strict";
import { PROMISE_IDEAS, cleanPromise, promiseNames, publicPromise } from "./promises.mjs";

const ok = { furbaby: "Mochi", person: "Ana", promise: "We’ll join our first pack walk." };

test("a good promise is tidied and kept", () => {
  assert.deepEqual(cleanPromise({ furbaby: "  Mochi ", person: "Ana", promise: "We’ll   walk\nmore." }).value, { furbaby: "Mochi", person: "Ana", promise: "We’ll walk more." });
  assert.equal(cleanPromise({ ...ok, furbaby: "" }).value.furbaby, null);
  assert.equal(cleanPromise({ ...ok, person: "Niño" }).value.person, "Niño");
  for (const idea of PROMISE_IDEAS) assert.ok(cleanPromise({ ...ok, promise: idea.text }).value, idea.label);
});

test("a name and a promise are required, and must fit", () => {
  assert.match(cleanPromise({ ...ok, person: " " }).error, /first name/);
  assert.match(cleanPromise({ ...ok, promise: "" }).error, /promise/);
  assert.match(cleanPromise({ ...ok, furbaby: "Bartholomew" }).error, /10 characters/);
  assert.match(cleanPromise({ ...ok, promise: "a".repeat(91) }).error, /90/);
  assert.match(cleanPromise({ ...ok, person: "<b>Ana" }).error, /letters/);
  assert.ok(cleanPromise(null).error);
});

test("contact details never get through", () => {
  for (const promise of ["Visit https://x.test", "see www.x", "buy at spam.com now", "DM @ana", "mail a@b.ph", "text 0917 123 4567"]) {
    assert.match(cleanPromise({ ...ok, promise }).error, /public/, promise);
  }
  assert.ok(cleanPromise({ ...ok, promise: "100 free hugs in 2027." }).value);
});

test("the website never gets the status or the reviewer", () => {
  const shown = publicPromise({ id: "7", furbaby_name: null, person_name: "Ana", promise: "Hi", ball: "blue", status: "pending", reviewed_by: "x@y.z" });
  assert.deepEqual(shown, { id: 7, furbaby: "", person: "Ana", promise: "Hi", ball: "gold" });
  assert.equal(promiseNames(shown), "Ana");
  assert.equal(promiseNames({ furbaby: "Mochi", person: "Ana" }), "Mochi & Ana");
});
