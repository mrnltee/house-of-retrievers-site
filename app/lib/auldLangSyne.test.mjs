import test from "node:test";
import assert from "node:assert/strict";
import { CHORDS, LINES, pitch, playAuldLangSyne } from "./auldLangSyne.mjs";

const beats = (line) => line.split(" ").reduce((sum, note) => sum + Number(note.split(":")[1] ?? 1), 0);

test("the tune is the verse and chorus: four lines of four bars, each from the beat before, over a chord a half bar", () => {
  assert.equal(Math.round(pitch("A4")), 440);
  assert.equal(Math.round(pitch("C6")), 1047);
  assert.equal(LINES.length, 4);
  for (const line of LINES) {
    for (const note of line.split(" ")) assert.match(note, /^([GA]5|[A-G]6)(:(\.5|1\.5|3))?$/, line);
    assert.equal(beats(line), 16, line);
  }
  assert.equal(CHORDS.split(" ").length, 4 * 8);
  assert.match(LINES.at(-1), / C6:3$/, "it comes home to C");
});

/** Plays on a stand-in for the browser's AudioContext: what was started and stopped, and what was faded or cut. */
function play(onEnd) {
  const sources = [];
  const faded = [];
  const param = () => ({ value: 0, setTargetAtTime: (value) => faded.push(value), setValueAtTime() {}, linearRampToValueAtTime() {}, exponentialRampToValueAtTime(value) { assert.ok(value > 0, "browsers refuse a ramp to 0"); } });
  const node = () => ({ gain: param(), frequency: param(), detune: param(), delayTime: param(), connect: (to) => to });
  const source = () => { const made = { ...node(), start: (at) => { made.from = at; }, stop: (at) => { made.to = at; } }; sources.push(made); return made; };
  const stop = playAuldLangSyne({ currentTime: 2, destination: {}, createGain: node, createDelay: node, createBiquadFilter: node, createOscillator: source }, onEnd);
  return { sources, faded, stop };
}

test("everything starts and stops on time, and it says when it is over", () => {
  let over = 0;
  const { sources } = play(() => { over += 1; });
  for (const { from, to } of sources) assert.ok(from >= 2 && to > from && to < 2 + 60);
  const last = sources.filter((made) => made.onended);
  assert.equal(last.length, 1);
  assert.equal(last[0].to, Math.max(...sources.map((made) => made.to)));
  last[0].onended();
  assert.equal(over, 1);
});

test("stopping fades it out, and then it never says it is over", (t) => {
  t.mock.timers.enable({ apis: ["setTimeout"] });
  const { sources, faded, stop } = play(() => assert.fail("it was stopped"));
  stop();
  assert.deepEqual(faded, [0]);
  assert.equal(sources.filter((made) => made.onended).length, 0);
});
