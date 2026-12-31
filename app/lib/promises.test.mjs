import test from "node:test";
import assert from "node:assert/strict";
import { existsSync, readFileSync, readdirSync } from "node:fs";
import { BALLS, PROMISE_IDEAS, REACTIONS, ballInk, ballLettering, ballLines, cleanPromise, pickBall, promiseNames, publicPromise, readReaction } from "./promises.mjs";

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
  assert.match(cleanPromise({ ...ok, furbaby: "Bartholomew Jones" }).error, /16 characters/);
  assert.match(cleanPromise({ ...ok, promise: "a".repeat(141) }).error, /140/);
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
  const shown = publicPromise({ id: "7", furbaby_name: null, person_name: "Ana", promise: "Hi", ball: "teal", status: "pending", reviewed_by: "x@y.z" });
  assert.deepEqual(shown, { id: 7, furbaby: "", person: "Ana", promise: "Hi", ball: "gold", reactions: { heart: 0, thumbsUp: 0, party: 0, paw: 0 } });
  assert.equal(promiseNames(shown), "Ana");
  assert.equal(promiseNames({ furbaby: "Mochi", person: "Ana" }), "Mochi & Ana");
});

test("long names with a space take two even lines on the ball", () => {
  assert.deepEqual(ballLines("Mochi"), ["Mochi"]);
  assert.deepEqual(ballLines("Ana Marie"), ["Ana Marie"]);
  assert.deepEqual(ballLines("Bartholomew"), ["Bartholomew"]);
  assert.deepEqual(ballLines("Princess Luna"), ["Princess", "Luna"]);
  assert.deepEqual(ballLines("Sir Max A Lot"), ["Sir Max", "A Lot"]);
});

test("the lettering on a ball shrinks as the names grow, and leaves out who isn't there", () => {
  const short = ballLettering({ furbaby: "Mochi", person: "Ana" });
  assert.deepEqual([short.name, short.and], [["Mochi"], "& Ana"]);
  const long = ballLettering({ furbaby: "Bartholomew", person: "Maximilian" });
  assert.ok(long.nameSize < short.nameSize && long.andSize < short.andSize);
  assert.deepEqual([ballLettering({ furbaby: "", person: "Ana" }).name, ballLettering({ furbaby: "", person: "Ana" }).and], [["Ana"], ""]);
  assert.deepEqual(ballLettering({}).name, ["You"]);
  assert.notEqual(ballInk("black"), ballInk("cream"));
});

test("a picked ball colour is kept; anything else becomes one of ours", () => {
  for (const ball of BALLS) assert.equal(pickBall(ball), ball);
  for (const odd of [undefined, "", "teal", ["red"], {}]) assert.ok(BALLS.includes(pickBall(odd)));
});

test("a reaction is one of ours, on a real promise, given or taken back", () => {
  assert.deepEqual(readReaction({ id: 12, kind: "heart", on: true }), { id: 12, kind: "heart", step: 1 });
  assert.deepEqual(readReaction({ id: 12, kind: "paw", on: false }), { id: 12, kind: "paw", step: -1 });
  const good = { id: 12, kind: "heart", on: true };
  for (const bad of [null, "heart", {}, { ...good, id: 0 }, { ...good, id: -3 }, { ...good, id: 1.5 }, { ...good, id: "12" }, { ...good, kind: "angry" }, { ...good, kind: "constructor" }, { ...good, kind: ["heart"] }, { ...good, on: 1 }, { id: 12, kind: "heart" }]) {
    assert.equal(readReaction(bad), null, JSON.stringify(bad));
  }
});

test("a promise goes out with a number for each of our reactions, and no others", () => {
  const row = { id: "5", person_name: "Ana", promise: "Walk more.", ball: "red" };
  assert.deepEqual(publicPromise({ ...row, reactions: { heart: 3, angry: 9 } }).reactions, { heart: 3, thumbsUp: 0, party: 0, paw: 0 });
  assert.deepEqual(publicPromise(row).reactions, { heart: 0, thumbsUp: 0, party: 0, paw: 0 });
});

test("every reaction has an icon, its own ball and its own burst", () => {
  const icons = readFileSync("app/components/Icon.jsx", "utf8");
  const css = readFileSync("app/globals.css", "utf8");
  for (const { key } of REACTIONS) {
    assert.match(icons, new RegExp(`^  ${key}: `, "m"), key);
    assert.ok(css.includes(`.promise-react .is-${key} {`), `${key} ball`);
    assert.ok(css.includes(`.promise-burst.is-${key} > span {`), `${key} burst`);
  }
});

test("every ball colour has its two pictures, and the database takes it", () => {
  for (const colour of ["orange", "lime", "purple", "black"]) assert.ok(BALLS.includes(colour), colour);
  const allowed = readdirSync("db/migrations").sort().map((name) => readFileSync(`db/migrations/${name}`, "utf8")).filter((sql) => /ball IN \(/.test(sql)).at(-1);
  for (const colour of BALLS) {
    for (const size of ["", "-s"]) assert.ok(existsSync(`public/promises/ball-${colour}${size}.webp`), colour + size);
    assert.ok(allowed.includes(`'${colour}'`), `${colour} in the last migration that lists them`);
  }
});
