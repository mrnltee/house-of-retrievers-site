import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { HO_FROM, pitch, playChristmas, TUNES } from "./christmasSound.mjs";

/** Plays on a stand-in for the browser's AudioContext: what was started and stopped, and how to stop it all. */
function play(laugh, ...tune) {
  const sources = [];
  const cuts = [];
  const param = () => ({ value: 0, setValueAtTime() {}, exponentialRampToValueAtTime(value) { assert.ok(value > 0, "browsers refuse a ramp to 0"); } });
  const node = () => ({ gain: param(), frequency: param(), Q: param(), connect: (to) => to, disconnect: () => cuts.push(1) });
  const source = () => {
    const made = { ...node(), start: (at) => { made.from = at; }, stop: (at) => { made.to = at; } };
    sources.push(made);
    return made;
  };
  const stop = playChristmas({
    currentTime: 3, sampleRate: 100, destination: {}, createGain: node, createBiquadFilter: node, createOscillator: source, createBufferSource: source,
    createBuffer: (_, length) => ({ getChannelData: () => new Float32Array(length) }),
  }, laugh, ...tune);
  return { sources, cuts, stop, notes: sources.filter((made) => made.type === "sine").map((made) => made.frequency.value) };
}

test("every tune is in bell range and over before the laugh, which ends before Santa lands", () => {
  const flight = Number(readFileSync("app/holiday.css", "utf8").match(/santa-fly (\d+)s/)[1]);
  const laugh = { duration: 2.3 };
  assert.equal(Math.round(pitch("A4")), 440);
  assert.equal(Math.round(pitch("C6")), 1047);
  for (const tune of TUNES) {
    const [name, beat, notes] = tune;
    for (const note of notes.split(" ")) assert.match(note, /^([GAB]5|[A-G]6|C7)(:(\.25|\.5|\.75|1\.5|2|3|4))?$/, name);
    const beats = notes.split(" ").reduce((sum, note) => sum + Number(note.split(":")[1] ?? 1), 0);
    assert.ok(Number.isInteger(beats) && beats * beat > 3.9 && beats * beat < HO_FROM - 0.2, `${name}: ${beats} beats, ${beats * beat} s`);
    const { sources } = play(laugh, tune);
    assert.equal(sources.filter(({ buffer }) => buffer === laugh).length, 1);
    for (const { from, to = from + laugh.duration } of sources) assert.ok(from >= 3 && to > from && to < 3 + flight, `${name}: ${from} to ${to}`);
  }
});

test("left to itself it plays any of the tunes, never the same one twice running, and can be stopped", () => {
  const heard = Array.from({ length: 400 }, () => play().notes.join());
  assert.equal(new Set(heard).size, TUNES.length);
  heard.forEach((notes, i) => assert.notEqual(notes, heard[i - 1]));
  const { stop, cuts } = play();
  stop();
  assert.equal(cuts.length, 1);
});
