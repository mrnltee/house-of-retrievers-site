import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { playChristmas } from "./christmasSound.mjs";

test("every note ends, before Santa lands, and the whole thing can be stopped", () => {
  const sources = [];
  let cut = 0;
  const param = { value: 0, setValueAtTime() {}, exponentialRampToValueAtTime(value) { assert.ok(value > 0, "browsers refuse a ramp to 0"); } };
  const node = () => ({ gain: param, frequency: param, Q: param, connect: (to) => to, disconnect: () => { cut += 1; } });
  const source = () => {
    const made = { ...node(), start: (at) => { made.from = at; }, stop: (at) => { made.to = at; } };
    sources.push(made);
    return made;
  };
  const stop = playChristmas({
    currentTime: 3, sampleRate: 100, destination: {}, createGain: node, createBiquadFilter: node, createOscillator: source, createBufferSource: source,
    createBuffer: (_, length) => ({ getChannelData: () => new Float32Array(length) }),
  });
  const flight = Number(readFileSync("app/holiday.css", "utf8").match(/santa-fly (\d+)s/)[1]);
  assert.ok(sources.length > 30);
  for (const { from, to } of sources) assert.ok(from >= 3 && to > from && to < 3 + flight, `${from} to ${to}`);
  stop();
  assert.equal(cut, 1);
});
