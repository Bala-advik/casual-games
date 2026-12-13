/**
 * Deterministic PRNG utilities for seeded Sudoku generation and daily challenges.
 */

/**
 * FNV-1a 32-bit unsigned hash of a string (or stringifiable value).
 * @param {string|number} input
 * @returns {number} Unsigned 32-bit integer
 */
export function hashString(input) {
  const str = String(input ?? '');
  let hash = 2166136261;
  for (let i = 0; i < str.length; i += 1) {
    hash ^= str.charCodeAt(i);
    hash = Math.imul(hash, 16777619);
  }
  return hash >>> 0;
}

/**
 * Mulberry32 deterministic PRNG.
 * @param {number|string} seed
 * @returns {() => number} Function returning floats in [0, 1)
 */
export function mulberry32(seed) {
  let state = typeof seed === 'number' && Number.isFinite(seed)
    ? seed >>> 0
    : hashString(seed);

  return function next() {
    state = (state + 0x6d2b79f5) >>> 0;
    let t = Math.imul(state ^ (state >>> 15), 1 | state);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/**
 * Returns a new Fisher-Yates shuffled copy of `items` using `rng`.
 * @template T
 * @param {readonly T[]} items
 * @param {() => number} [rng=Math.random]
 * @returns {T[]}
 */
export function shuffleWithRng(items, rng = Math.random) {
  const arr = Array.from(items);
  for (let i = arr.length - 1; i > 0; i -= 1) {
    const j = Math.floor(rng() * (i + 1));
    const tmp = arr[i];
    arr[i] = arr[j];
    arr[j] = tmp;
  }
  return arr;
}
