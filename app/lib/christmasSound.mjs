/**
 * The Christmas look's sound: the first line of an old carol, picked at random, on small bells with sleigh
 * bells shaking under it, made with Web Audio, then a recording of Santa's laugh. The tunes are all from
 * before 1900 and out of copyright. A modern song (Rudolph, All I Want for Christmas) needs a licence.
 */
/** [name, seconds a beat, notes]: "E6:2" is an E held for two beats, "E6" for one. In C or A minor, so no sharps. Each ends before Santa laughs. */
export const TUNES = [
  ["Jingle Bells", 0.27, "E6 E6 E6:2 E6 E6 E6:2 E6 G6 C6:1.5 D6:.5 E6:4"],
  ["Deck the Halls", 0.27, "G6:1.5 F6:.5 E6 D6 C6 D6 E6 C6 D6:.5 E6:.5 F6:.5 D6:.5 E6:1.5 D6:.5 C6 B5 C6:2"],
  ["Joy to the World", 0.52, "C7 B6:.75 A6:.25 G6:1.5 F6:.5 E6 D6 C6:2"],
  ["Auld Lang Syne", 0.28, "G5 C6:1.5 C6:.5 C6 E6 D6:1.5 C6:.5 D6 E6 C6:1.5 C6:.5 E6 G6 A6:3"],
  ["We Wish You a Merry Christmas", 0.36, "G5 C6 C6:.5 D6:.5 C6:.5 B5:.5 A5 A5 A5 D6 D6:.5 E6:.5 D6:.5 C6:.5 B5 G5"],
  ["Silent Night", 0.37, "G6:1.5 A6:.5 G6 E6:3 G6:1.5 A6:.5 G6 E6:3"],
  ["O Christmas Tree", 0.37, "G5 C6:.75 C6:.25 C6 D6 E6:.75 E6:.25 E6:1.5 E6:.5 D6:.5 E6:.5 F6 B5 D6 C6"],
  ["God Rest Ye Merry, Gentlemen", 0.28, "A5 A5 E6 E6 D6 C6 B5 A5 G5 A5 B5 C6 D6 E6:3"],
  ["Hark! The Herald Angels Sing", 0.5, "G5 C6 C6:1.5 B5:.5 C6 E6 E6 D6"],
  ["O Come, All Ye Faithful", 0.48, "C6 C6:2 G5 C6 D6:2 G5:2"],
  ["The First Noel", 0.37, "E6:.5 D6:.5 C6:1.5 D6:.5 E6:.5 F6:.5 G6:2 A6:.5 B6:.5 C7 B6 A6 G6:2"],
  ["Angels We Have Heard on High", 0.52, "E6 E6 E6 G6 G6:1.5 F6:.5 E6:2"],
  ["Good King Wenceslas", 0.27, "C6 C6 C6 D6 C6 C6 G5:2 A5 G5 A5 B5 C6:2 C6:2"],
  ["Ding Dong Merrily on High", 0.27, "C6 C6 D6:.5 C6:.5 B5:.5 A5:.5 G5:3 G5 A5 C6 C6 B5 C6:2 C6:2"],
  ["Away in a Manger", 0.37, "G6 G6:1.5 F6:.5 E6 E6:1.5 D6:.5 C6 C6 B5 A5 G5:2"],
];
export const HO_FROM = 4.7;

/** A note's place in this string is its place among the octave's twelve keys. */
const KEYS = "C D EF G A B";
export const pitch = (note) => 440 * 2 ** ((KEYS.indexOf(note[0]) + 12 * note[1] - 57) / 12);

let last;
/** Any tune but the one just played. */
function nextTune() {
  const others = TUNES.filter((tune) => tune !== last);
  last = others[Math.floor(Math.random() * others.length)];
  return last;
}

/** Plays one tune on `ctx`, quietly, then `laugh` (an AudioBuffer) once that has loaded. Returns a function that stops it at once. */
export function playChristmas(ctx, laugh, [, beat, notes] = nextTune()) {
  const start = ctx.currentTime + 0.05;
  const out = ctx.createGain();
  out.gain.value = 0.5;
  out.connect(ctx.destination);

  const noise = ctx.createBuffer(1, ctx.sampleRate, ctx.sampleRate);
  const samples = noise.getChannelData(0);
  for (let i = 0; i < samples.length; i++) samples[i] = Math.random() * 2 - 1;

  /** A gain that rises to `level` and dies away, with its source started and stopped around it. */
  const strike = (source, at, level, attack, length, to = out) => {
    const gain = ctx.createGain();
    gain.gain.setValueAtTime(0.0001, at);
    gain.gain.exponentialRampToValueAtTime(level, at + attack);
    gain.gain.exponentialRampToValueAtTime(0.0001, at + length);
    source.connect(gain).connect(to);
    source.start(at);
    source.stop(at + length + 0.02);
  };
  const tone = (type, frequency) => {
    const osc = ctx.createOscillator();
    osc.type = type;
    osc.frequency.value = frequency;
    return osc;
  };
  const hiss = () => {
    const source = ctx.createBufferSource();
    source.buffer = noise;
    source.loop = true;
    return source;
  };
  const filter = (type, frequency, q, level, to) => {
    const node = ctx.createBiquadFilter();
    const gain = ctx.createGain();
    node.type = type;
    node.frequency.value = frequency;
    node.Q.value = q;
    gain.gain.value = level;
    node.connect(gain).connect(to);
    return node;
  };

  // A bell's overtones aren't a neat series, and the high ones die first.
  let at = start;
  for (const [note, beats = 1] of notes.split(" ").map((part) => part.split(":"))) {
    [[1, 0.2, 1.1], [2.76, 0.07, 0.5], [5.4, 0.03, 0.22]].forEach(([ratio, level, length]) => strike(tone("sine", pitch(note) * ratio), at, level, 0.004, length));
    at += beats * beat;
  }

  const shaker = ctx.createGain();
  shaker.connect(out);
  const rattle = [5200, 6900, 8700].map((frequency) => filter("bandpass", frequency, 14, 1, shaker));
  const halves = Math.round((at - start) / beat * 2);
  for (let half = 0; half < halves; half++) {
    const source = hiss();
    const all = ctx.createGain();
    rattle.forEach((node) => all.connect(node));
    strike(source, start + half * beat * 0.5, half % 2 ? 0.16 : 0.42, 0.006, 0.12, all);
  }

  if (laugh) {
    const santa = ctx.createBufferSource();
    santa.buffer = laugh;
    santa.connect(out);
    santa.start(start + HO_FROM);
  }

  return () => out.disconnect();
}
