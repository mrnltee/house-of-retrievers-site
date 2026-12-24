/**
 * The Christmas look's sound, made with Web Audio so there is no recording to license or load: the first
 * line of "Jingle Bells" (James Pierpont, 1857, public domain) on small bells with sleigh bells shaking
 * under it, then Santa's "ho ho ho".
 */
const BEAT = 0.27;
const [C, D, E, G] = [1046.5, 1174.66, 1318.51, 1567.98];
/** [note, beat it starts on] */
const TUNE = [[E, 0], [E, 1], [E, 2], [E, 4], [E, 5], [E, 6], [E, 8], [G, 9], [C, 10], [D, 11.5], [E, 12]];
const HO_FROM = 4.7;

/** Plays it once on `ctx`, quietly. Returns a function that stops it at once. */
export function playChristmas(ctx) {
  const start = ctx.currentTime + 0.05;
  const out = ctx.createGain();
  out.gain.value = 0.5;
  out.connect(ctx.destination);

  const noise = ctx.createBuffer(1, ctx.sampleRate, ctx.sampleRate);
  const samples = noise.getChannelData(0);
  for (let i = 0; i < samples.length; i++) samples[i] = Math.random() * 2 - 1;

  /** A gain that rises to `level`, holds it (a voice, not a bell) and dies away, with its source started and stopped around it. */
  const strike = (source, at, level, attack, length, to = out, hold = 0) => {
    const gain = ctx.createGain();
    gain.gain.setValueAtTime(0.0001, at);
    gain.gain.exponentialRampToValueAtTime(level, at + attack);
    if (hold) gain.gain.setValueAtTime(level, at + attack + hold);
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

  // A deep voice through the mouth shape of "oh": two strong resonances, one faint one.
  const mouth = ctx.createGain();
  mouth.connect(out);
  const vowel = [[430, 4, 2.6], [800, 5, 1.9], [2350, 9, 0.3]].map(([frequency, q, level]) => filter("bandpass", frequency, q, level, mouth));
  const throat = ctx.createGain();
  vowel.forEach((node) => throat.connect(node));
  [138, 126, 112].forEach((pitch, i) => {
    const at = start + HO_FROM + i * 0.52;
    strike(hiss(), at, 1.1, 0.03, 0.13, throat);
    const voice = tone("sawtooth", pitch);
    voice.frequency.setValueAtTime(pitch * 1.12, at + 0.07);
    voice.frequency.exponentialRampToValueAtTime(pitch * 0.82, at + 0.45);
    strike(voice, at + 0.07, 0.55, 0.05, i === 2 ? 0.7 : 0.42, throat, i === 2 ? 0.26 : 0.17);
  });

  return () => out.disconnect();
}
