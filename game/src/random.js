// A small seeded random number generator (mulberry32): the same seed gives the same canyon,
// the same rings and the same screenshot scenes, which is what makes the staged shots repeatable.
// The world draws every random number from one stream created at boot, so a whole flight
// replays identically from its seed.

export function createRandom(seed) {
  let a = seed | 0;
  return function random() {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** A stable hash of an integer, for rock strata and cloud shapes that must not flicker. */
export function hash01(n) {
  let t = Math.imul(n | 0, 2654435761);
  t ^= t >>> 15;
  t = Math.imul(t, 2246822519);
  t ^= t >>> 13;
  return (t >>> 0) / 4294967296;
}

/** Smooth 1-D value noise from hash01, for the canyon's winding centreline. */
export function noise1(x) {
  const i = Math.floor(x);
  const f = x - i;
  const u = f * f * (3 - 2 * f);
  return hash01(i) * (1 - u) + hash01(i + 1) * u;
}
