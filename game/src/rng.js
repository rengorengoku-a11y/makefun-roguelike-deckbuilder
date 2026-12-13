// Deterministic seeded random number generation (mulberry32).
// Every random decision in Emberline flows through one of these generators,
// so a given seed always produces the same run, map, shuffles and rewards.

export function hashSeedString(text) {
  let hash = 2166136261 >>> 0;
  const str = String(text);
  for (let i = 0; i < str.length; i++) {
    hash ^= str.charCodeAt(i);
    hash = Math.imul(hash, 16777619);
  }
  return hash >>> 0;
}

export function createRng(seed) {
  let state = (typeof seed === "number" ? seed >>> 0 : hashSeedString(seed)) || 1;
  function nextFloat() {
    state = (state + 0x6d2b79f5) >>> 0;
    let t = state;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  }
  function nextInt(minInclusive, maxInclusive) {
    return minInclusive + Math.floor(nextFloat() * (maxInclusive - minInclusive + 1));
  }
  function pickOne(items) {
    return items[Math.floor(nextFloat() * items.length)];
  }
  function shuffleInPlace(items) {
    for (let i = items.length - 1; i > 0; i--) {
      const j = Math.floor(nextFloat() * (i + 1));
      const tmp = items[i];
      items[i] = items[j];
      items[j] = tmp;
    }
    return items;
  }
  function chance(probability) {
    return nextFloat() < probability;
  }
  return { nextFloat, nextInt, pickOne, shuffleInPlace, chance };
}
