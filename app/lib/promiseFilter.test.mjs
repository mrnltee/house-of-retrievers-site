import test from "node:test";
import assert from "node:assert/strict";
import { flagPromise } from "./promiseFilter.mjs";
import { PROMISE_IDEAS } from "./promises.mjs";

const flag = (promise, furbaby = "Mochi", person = "Ana") => flagPromise({ promise, furbaby, person });

test("ordinary promises show at once", () => {
  for (const promise of [
    ...PROMISE_IDEAS.map((i) => i.text), "I wish it were easier, but we’ll walk daily.", "Our Cocker Spaniel will learn to sit.", "We’ll give 100 free hugs in 2027!!",
    "Aalagaan ko si Bantay araw-araw.", "Mas mahabang lakad kasama ang mga aso.", "We’ll help 5 shelters & 3 rescues.", "Magpapabakuna kami ngayong taon.", "Sooo many walks!", "We’ll assist at class events.", "NO MORE treats at 10pm.",
  ]) assert.equal(flag(promise), null, promise);
  assert.equal(flagPromise({ promise: "We’ll walk more.", furbaby: null, person: "Niño" }), null);
});

test("rude words are held, however they are spelled", () => {
  for (const promise of ["You are all gago", "g4go kayo", "tang ina mo", "PUTANGINA", "f u c k this", "fuuuuck", "sh1t happens", "bobo ka", "ang tanga mo talaga", "ulol!"]) assert.equal(flag(promise), "language", promise);
  assert.equal(flag("We’ll walk more.", "Puta"), "language");
  assert.equal(flag("We’ll walk more.", "Mochi", "Gago"), "language");
});

test("spam and anything like code are held", () => {
  for (const promise of ["Play at our casino today", "Fast loan approval", "Earn money from home", "BUY OUR DOG FOOD TODAY", "aaaaaaaaaaaa", "sdfkjghsdkfjgh", "ok"]) assert.equal(flag(promise), "spam", promise);
  for (const promise of ["<script>alert(1)</script>", "<img src=x onerror=alert(1)>", "'; DROP TABLE promises; --", "{{7*7}}", "javascript:alert(1)"]) assert.equal(flag(promise), "code", promise);
});
