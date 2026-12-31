import test from "node:test";
import assert from "node:assert/strict";
import { bounceFrames } from "./promiseMotion.mjs";

const height = (frame) => 0 - Number(/translateY\((-?[\d.]+)px\)/.exec(frame.transform)[1]);

for (const [name, options, start] of [["a hop", {}, 0], ["a spin", { spin: true }, 0], ["a drop", { drop: true }, 100]]) {
  test(`${name} starts where it should and always ends still, on the grass`, () => {
    const { ball, shadow, duration } = bounceFrames(100, options);
    for (const frames of [ball, shadow]) {
      const offsets = frames.map((f) => f.offset);
      assert.equal(offsets[0], 0);
      assert.equal(offsets.at(-1), 1); // the browser refuses anything past 1
      assert.deepEqual(offsets, [...offsets].sort((a, b) => a - b));
    }
    const moves = ball.filter((f) => f.transform);
    assert.equal(height(moves[0]), start);
    assert.equal(height(moves.at(-1)), 0);
    assert.equal(Number(/rotate\((-?[\d.]+)deg\)/.exec(moves.at(-1).transform)[1]) % 360, 0);
    assert.deepEqual(shadow.at(-1).opacity, 1);
    assert.ok(duration > 300 && duration < 1500, String(duration));
  });
}

test("each bounce is lower than the last, and a higher one takes longer", () => {
  const tops = bounceFrames(100, { drop: true }).ball.filter((f) => f.transform).map(height).filter(Boolean);
  assert.deepEqual(tops, [...tops].sort((a, b) => b - a));
  assert.ok(bounceFrames(200).duration > bounceFrames(50).duration);
});
