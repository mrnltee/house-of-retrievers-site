/**
 * Auld Lang Syne for New Year's Day (NewYearSong.jsx): the verse and the chorus on small bells over soft chords, about 40 seconds,
 * made with Web Audio, so there is no file to load. The tune was printed in 1799 and is out of copyright; this is our own playing of it.
 */

/** "C6:1.5" is a C held for a beat and a half, "C6" for one. A line starts on the beat before its first bar. */
export const LINES = [
  "G5 C6:1.5 C6:.5 C6 E6 D6:1.5 C6:.5 D6 E6 C6:1.5 C6:.5 E6 G6 A6:3",
  "A6 G6:1.5 E6:.5 E6 C6 D6:1.5 C6:.5 D6 E6 C6:1.5 A5:.5 A5 G5 C6:3",
  "A6 G6:1.5 E6:.5 E6 C6 D6:1.5 C6:.5 D6 A6 G6:1.5 E6:.5 E6 G6 A6:3",
  "A6 G6:1.5 E6:.5 E6 C6 D6:1.5 C6:.5 D6 E6 C6:1.5 A5:.5 A5 G5 C6:3",
];
/** Two beats each, eight to a line. */
export const CHORDS = "C Am Dm G C C F F C Am Dm G F G C C C Am Dm G C C F F C Am Dm G F G C C";
const VOICES = { C: "C3 G3 C4 E4", Am: "A2 E3 A3 C4", Dm: "D3 A3 D4 F4", G: "G2 D3 G3 B3", F: "F2 C3 F3 A3" };
const BEAT = 0.56;

/** A note's place in this string is its place among the octave's twelve keys. */
const KEYS = "C D EF G A B";
export const pitch = (note) => 440 * 2 ** ((KEYS.indexOf(note[0]) + 12 * note[1] - 57) / 12);

/** Plays it once on `ctx` and calls `onEnd` when the last note has died away. Returns a function that fades it out at once instead. */
export function playAuldLangSyne(ctx, onEnd) {
  const out = ctx.createGain();
  out.gain.value = 0.75;
  out.connect(ctx.destination);
  const bells = ctx.createGain();
  const echo = ctx.createDelay();
  const softer = ctx.createGain();
  echo.delayTime.value = 0.36;
  softer.gain.value = 0.24;
  bells.connect(out);
  bells.connect(echo).connect(softer).connect(out);
  const chords = ctx.createBiquadFilter();
  chords.type = "lowpass";
  chords.frequency.value = 1100;
  chords.connect(out);

  let last = { end: 0 };
  /** One tone: up to `level` in `attack` seconds, held until `hold`, gone by `length`. */
  const tone = (to, type, frequency, at, level, attack, hold, length) => {
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = type;
    osc.frequency.value = frequency;
    gain.gain.setValueAtTime(0.0001, at);
    gain.gain.linearRampToValueAtTime(level, at + attack);
    gain.gain.setValueAtTime(level, at + hold);
    gain.gain.exponentialRampToValueAtTime(0.0001, at + length);
    osc.connect(gain).connect(to);
    osc.start(at);
    osc.stop(at + length);
    if (at + length > last.end) last = { osc, end: at + length };
  };

  const start = ctx.currentTime + 0.1;
  let at = start;
  for (const [note, beats = 1] of LINES.join(" ").split(" ").map((part) => part.split(":"))) {
    // A small bell: the note, a warm octave under it, and a bright partial that dies first.
    [[1, 0.2, 2.2], [0.5, 0.09, 1.8], [2, 0.035, 0.9], [3.93, 0.022, 0.35]].forEach(([ratio, level, length]) => tone(bells, "sine", pitch(note) * ratio, at, level, 0.006, 0.02, length));
    at += beats * BEAT;
  }
  CHORDS.split(" ").forEach((chord, i, all) => {
    const from = start + (1 + i * 2) * BEAT;
    const held = (i === all.length - 1 ? 4 : 2) * BEAT;
    VOICES[chord].split(" ").forEach((note) => tone(chords, "triangle", pitch(note), from, 0.055, 0.22, held, held + 0.7));
  });

  last.osc.onended = onEnd;
  return () => {
    last.osc.onended = null;
    out.gain.setTargetAtTime(0, ctx.currentTime, 0.12);
    setTimeout(() => out.disconnect(), 900);
  };
}
