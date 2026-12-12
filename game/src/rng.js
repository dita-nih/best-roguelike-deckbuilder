// rng.js — seeded randomness for Ember Archive.
// Every random choice in the game flows through a mulberry32 generator created
// from the run seed, so a seed always produces the same map, shuffles and rewards.
// Nothing here reads the clock or any unseeded randomness source.

/** Create a mulberry32 pseudo-random generator from a 32-bit seed. */
export function mulberry32(seed) {
  let a = seed >>> 0;
  return function next() {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** Turn any string or number into a stable 32-bit seed (FNV-1a hash). */
export function seedFrom(value) {
  const text = String(value);
  let hash = 0x811c9dc5;
  for (let i = 0; i < text.length; i++) {
    hash ^= text.charCodeAt(i);
    hash = Math.imul(hash, 0x01000193);
  }
  return hash >>> 0;
}

/** Integer in [min, max], inclusive on both ends. */
export function randInt(rng, min, max) {
  return min + Math.floor(rng() * (max - min + 1));
}

/** One element of a non-empty array, chosen by the generator. */
export function pick(rng, items) {
  return items[Math.floor(rng() * items.length)];
}

/** Fisher-Yates shuffle in place; returns the same array for chaining. */
export function shuffle(rng, items) {
  for (let i = items.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    [items[i], items[j]] = [items[j], items[i]];
  }
  return items;
}

/**
 * Weighted pick: entries are [value, weight] pairs; returns one value.
 * Used for card rarities, enemy moves and map node types.
 */
export function weightedPick(rng, entries) {
  let total = 0;
  for (const [, weight] of entries) total += weight;
  let roll = rng() * total;
  for (const [value, weight] of entries) {
    roll -= weight;
    if (roll < 0) return value;
  }
  return entries[entries.length - 1][0];
}

/** Sample `count` distinct items from a pool without replacement. */
export function sampleDistinct(rng, pool, count) {
  const copy = shuffle(rng, [...pool]);
  return copy.slice(0, Math.min(count, copy.length));
}
