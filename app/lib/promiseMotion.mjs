/** How the promise balls bounce. The ball leaves the grass; its shadow stays there, smaller and fainter while the ball is up. */

// [how high, beats since the last]. Each bounce is about a quarter as high as the one before and takes half as long.
const HOP = [[0, 0], [1, 4], [0, 4], [0.24, 2], [0, 2]];
const DROP = [[1, 0], [0, 4], [0.26, 2], [0, 2], [0.06, 1], [0, 1]];

/** Keyframes for a ball and its shadow. `drop` falls in from `height`; `spin` turns the ball all the way round on the first jump. */
export function bounceFrames(height, { drop = false, spin = false } = {}) {
  const path = drop ? DROP : HOP;
  const beats = path.reduce((sum, [, beat]) => sum + beat, 0);
  let at = 0;
  const steps = path.map(([up, beat], i) => ({ up, turn: spin ? Math.min(i, 2) * 180 : up * -16, offset: (at += beat) / beats, easing: up ? "cubic-bezier(.5, 0, .9, .6)" : "cubic-bezier(.1, .4, .5, 1)" }));
  const ball = steps.map(({ up, turn, offset, easing }) => ({ offset, easing, transform: `translateY(${-up * height}px) rotate(${turn}deg)` }));
  if (drop) ball.splice(0, 1, { ...ball[0], opacity: 0 }, { offset: 0.1, opacity: 1 });
  const shadow = steps.map(({ up, offset, easing }) => ({ offset, easing, opacity: 1 - up * (drop ? 1 : 0.5), transform: `scale(${1 - up * 0.4})` }));
  return { ball, shadow, duration: 6.5 * Math.sqrt(height) * beats };
}

/** This visitor asked their device for less motion. */
export const calm = () => window.matchMedia("(prefers-reduced-motion: reduce)").matches;

/** Bounces `ball` (its first child moves, its ::before is the shadow). `size` is how high, in ball widths. */
export function bounce(ball, size, { delay = 0, ...how } = {}) {
  const body = ball?.firstElementChild;
  // A ball already in the air isn't thrown again.
  if (!body || body.getAnimations().length || calm()) return;
  const frames = bounceFrames(ball.offsetWidth * size, how);
  const timing = { duration: frames.duration, delay, fill: "backwards" };
  body.animate(frames.ball, timing);
  ball.animate(frames.shadow, { ...timing, pseudoElement: "::before" });
}
