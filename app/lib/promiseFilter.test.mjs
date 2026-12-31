import test from "node:test";
import assert from "node:assert/strict";
import { flagPromise } from "./promiseFilter.mjs";
import { PROMISE_IDEAS } from "./promises.mjs";

const flag = (promise, furbaby = "Mochi", person = "Ana") => flagPromise({ promise, furbaby, person });

test("ordinary promises show at once", () => {
  for (const promise of [
    ...PROMISE_IDEAS.map((i) => i.text), "I wish it were easier, but we’ll walk daily.", "Our Cocker Spaniel will learn to sit.", "We’ll give 100 free hugs in 2027!!",
    "Aalagaan ko si Bantay araw-araw.", "Mas mahabang lakad kasama ang mga aso.", "We’ll help 5 shelters & 3 rescues.", "Magpapabakuna kami ngayong taon.", "Sooo many walks!", "We’ll assist at class events.", "NO MORE treats at 10pm.",
    "Love you <3", "WE WILL WALK EVERY DAY", "Titi Ana will visit.", "Leche flan for everyone!", "Pet", "Love lots!!!!!!", "Haaaaaappy walks", "A giveaway for rescues.", "We’ll run -- and play --", "More treats {always}", "5 > 3 walks a week", "Don't; stop walking", "Play fetch (every day)", "We’ll buy our dog a new bed.", "Less screens < more walks", "Order treats from local shelters.", "We’ll select toys from the shelter.",
  ]) assert.equal(flag(promise), null, promise);
  assert.equal(flagPromise({ promise: "We’ll walk more.", furbaby: null, person: "Niño" }), null);
  assert.equal(flagPromise({ promise: "Bobo and I will walk more.", furbaby: "Bobo", person: "Dick" }), null);
});

test("rude words are stopped, however they are spelled", () => {
  for (const promise of ["You are all gago", "g4go kayo", "tang ina mo", "PUTANGINA", "f u c k this", "fuuuuck", "sh1t happens", "bobo ka", "ang tanga mo talaga", "ulol!"]) assert.equal(flag(promise), "language", promise);
  assert.equal(flag("We’ll walk more.", "Puta"), "language");
  assert.equal(flag("We’ll walk more.", "Mochi", "Gago"), "language");
});

test("spam and anything like code are stopped", () => {
  for (const promise of ["Play at our casino today", "Fast loan approval", "Earn money from home", "Buy now, cheap dog food", "zzzzzzzz", "aaaaaaaaaaaa", "sdfkjghsdkfjgh", "ok"]) assert.equal(flag(promise), "spam", promise);
  for (const promise of ["<script>alert(1)</script>", "<img src=x onerror=alert(1)>", "'; DROP TABLE promises; --", "{{7*7}}", "${7*7}", "< img src=x>", "<svg/onload=alert(1)>", "%3Cscript%3E", "&#60;script", "x' OR '1'='1", "'; --", "fetch('/x')", "1 UNION SELECT email FROM admins", "javascript:alert(1)"]) assert.equal(flag(promise), "code", promise);
});
