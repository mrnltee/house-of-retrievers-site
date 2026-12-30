import test from "node:test";
import assert from "node:assert/strict";
import { HEADS, gaze } from "./packGaze.mjs";
import { packLineup } from "./packLineup.mjs";

test("every dog in the hero has a head to move, with its neck below it", () => {
  for (const { dog } of packLineup()) {
    const { head, neck } = HEADS[dog];
    assert.ok(head[1] < neck[1] && neck[1] < neck[2], dog);
  }
});

test("a dog lifts its nose to a high ball and lowers it to a low one, whichever way it faces", () => {
  assert.ok(gaze(1, 300, -400)[0] < 0 && gaze(1, 300, 400)[0] > 0);
  assert.equal(gaze(-1, -300, -400)[0], -gaze(1, 300, -400)[0]);
});

test("a dog facing us tilts towards the ball, and no head turns further than its neck allows", () => {
  assert.ok(gaze(0, 300, 0)[0] > 0 && gaze(0, -300, 0)[0] < 0);
  for (const faces of [1, 0, -1]) for (const far of [-9000, 9000]) {
    const [tilt, x, y] = gaze(faces, far, -far);
    assert.ok(Math.abs(tilt) <= 0.24 && Math.abs(x) <= 1 && Math.abs(y) <= 1);
  }
});
