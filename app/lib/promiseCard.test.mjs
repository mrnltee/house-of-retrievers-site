import test from "node:test";
import assert from "node:assert/strict";
import sharp from "sharp";
import { BALLS, PROMISE_LIMITS } from "./promises.mjs";
import { promiseCard } from "./promiseCard.js";
import { CARD } from "./share.mjs";

const longest = "We’ll visit a home for the elderly twice this year, bring blankets to a shelter, and learn one good manner every month until December comes.";

test("every ball color makes a picture Facebook and X accept, whatever the names and promise", async () => {
  const said = [longest, "Hi", "Donate ₱500 a month 💛", "💛💛💛", "a".repeat(PROMISE_LIMITS.promise)];
  const who = [["Mochi", "Ana"], ["", "Señor Peñafrancia"], ["김치", "민준"], ["Sir Max A Lot", "Maximilian-James"]];
  await Promise.all(BALLS.map(async (ball, i) => {
    const [furbaby, person] = who[i % who.length];
    const picture = await promiseCard({ furbaby, person, promise: said[i % said.length], ball });
    const { format, width, height } = await sharp(picture).metadata();
    assert.deepEqual({ format, width, height }, { format: "jpeg", ...CARD });
    assert.ok(picture.length < 1_000_000, `${ball}: ${picture.length} bytes`);
  }));
});

test("the longest promise stays in the sky, above the dogs and the ball", async () => {
  assert.equal(longest.length, PROMISE_LIMITS.promise);
  const rows = (top, height) => ({ left: 0, top, width: CARD.width, height });
  const difference = async (area) => {
    const pixels = (input) => sharp(input).extract(area).removeAlpha().raw().toBuffer();
    const [drawn, plain] = await Promise.all([pixels(await promiseCard({ furbaby: "Mochi", person: "Ana", promise: longest, ball: "blue" })), pixels("public/promises/share.webp")]);
    return drawn.reduce((most, value, i) => Math.max(most, Math.abs(value - plain[i])), 0);
  };
  assert.ok(await difference(rows(60, 120)) > 150, "the promise is there");
  assert.ok(await difference(rows(232, 12)) < 60, "nothing is drawn just above the ball");
});
