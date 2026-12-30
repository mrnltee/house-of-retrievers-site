/**
 * How each painted dog in the January 2027 hero looks at the visitor's cursor, which is a tennis ball there.
 * Places are shares of the dog's own picture: head and neck across its width and down its height, the head's
 * radius across its width. Everything above `neck[1]` moves fully, everything below `neck[2]` stays still.
 * faces: 1 painted looking right, -1 left, 0 towards us (tilts instead of nodding).
 */
export const HEADS = {
  aspin: { head: [0.54, 0.21], neck: [0.38, 0.3, 0.48], radius: 0.3, faces: 0 },
  beagle: { head: [0.56, 0.13], neck: [0.42, 0.22, 0.42], radius: 0.3, faces: 1 },
  chi: { head: [0.385, 0.25], neck: [0.42, 0.35, 0.52], radius: 0.3, faces: -1 },
  choc: { head: [0.46, 0.155], neck: [0.5, 0.25, 0.42], radius: 0.3, faces: -1 },
  golden: { head: [0.56, 0.11], neck: [0.5, 0.2, 0.36], radius: 0.3, faces: 1 },
  lab: { head: [0.565, 0.13], neck: [0.5, 0.22, 0.4], radius: 0.3, faces: 1 },
  mixed: { head: [0.29, 0.17], neck: [0.38, 0.26, 0.46], radius: 0.26, faces: -1 },
  poodle: { head: [0.47, 0.2], neck: [0.47, 0.32, 0.48], radius: 0.32, faces: -1 },
  shih: { head: [0.59, 0.25], neck: [0.52, 0.4, 0.62], radius: 0.32, faces: 0 },
};

const clamp = (n, most) => Math.max(-most, Math.min(most, n));

/**
 * Where a head goes for a ball dx, dy pixels from it (right and down, in the picture's own unmirrored direction).
 * @returns {number[]} tilt in radians (clockwise), then how far the face moves across and down, each -1 to 1
 */
export function gaze(faces, dx, dy) {
  const x = clamp(dx / 420, 1);
  const y = clamp(dy / 320, 1);
  if (!faces) return [x * 0.12, x, y];
  // Painted looking a little up, so level with the ball is a small nod down. A ball behind them only lifts the head.
  const up = Math.atan2(-dy, Math.max(dx * faces, 0) + 180);
  return [-faces * clamp((up - 0.3) * 0.26, 0.24), x, y];
}
