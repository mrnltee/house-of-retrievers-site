import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { playChristmas } from "./christmasSound.mjs";

test("every note and the laugh end before Santa lands, and the whole thing can be stopped", () => {
  const sources = [];
  let cut = 0;
  const param = { value: 0, setValueAtTime() {}, exponentialRampToValueAtTime(value) { assert.ok(value > 0, "browsers refuse a ramp to 0"); } };
  const node = () => ({ gain: param, frequency: param, Q: param, connect: (to) => to, disconnect: () => { cut += 1; } });
  const source = () => {
    const made = { ...node(), start: (at) => { made.from = at; }, stop: (at) => { made.to = at; } };
    sources.push(made);
    return made;
  };
  const laugh = { duration: 2.3 };
  const stop = playChristmas({
    currentTime: 3, sampleRate: 100, destination: {}, createGain: node, createBiquadFilter: node, createOscillator: source, createBufferSource: source,
    createBuffer: (_, length) => ({ getChannelData: () => new Float32Array(length) }),
  }, laugh);
  const flight = Number(readFileSync("app/holiday.css", "utf8").match(/santa-fly (\d+)s/)[1]);
  assert.ok(sources.length > 30);
  assert.equal(sources.filter(({ buffer }) => buffer === laugh).length, 1);
  for (const { from, to = from + laugh.duration } of sources) assert.ok(from >= 3 && to > from && to < 3 + flight, `${from} to ${to}`);
  stop();
  assert.equal(cut, 1);
});
