/**
 * The Christmas look's sound: the first line of "Jingle Bells" (James Pierpont, 1857, public domain) on
 * small bells with sleigh bells shaking under it, made with Web Audio, then a recording of Santa's laugh.
 */
const BEAT = 0.27;
const [C, D, E, G] = [1046.5, 1174.66, 1318.51, 1567.98];
/** [note, beat it starts on] */
const TUNE = [[E, 0], [E, 1], [E, 2], [E, 4], [E, 5], [E, 6], [E, 8], [G, 9], [C, 10], [D, 11.5], [E, 12]];
const HO_FROM = 4.7;

/** Plays it once on `ctx`, quietly, with `laugh` (an AudioBuffer) once that has loaded. Returns a function that stops it at once. */
export function playChristmas(ctx, laugh) {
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
  for (const [note, beat] of TUNE) {
    const at = start + beat * BEAT;
    [[1, 0.2, 1.1], [2.76, 0.07, 0.5], [5.4, 0.03, 0.22]].forEach(([ratio, level, length]) => strike(tone("sine", note * ratio), at, level, 0.004, length));
  }

  const shaker = ctx.createGain();
  shaker.connect(out);
  const rattle = [5200, 6900, 8700].map((frequency) => filter("bandpass", frequency, 14, 1, shaker));
  for (let half = 0; half < 32; half++) {
    const source = hiss();
    const all = ctx.createGain();
    rattle.forEach((node) => all.connect(node));
    strike(source, start + half * BEAT * 0.5, half % 2 ? 0.16 : 0.42, 0.006, 0.12, all);
  }

  if (laugh) {
    const santa = ctx.createBufferSource();
    santa.buffer = laugh;
    santa.connect(out);
    santa.start(start + HO_FROM);
  }

  return () => out.disconnect();
}
