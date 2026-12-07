// Kickoff Clash — a tiny seeded random number generator so a match set up
// from a seed always plays out the same way. Screenshots and replays use it;
// the live game seeds it from the clock.

// mulberry32: small, fast, good enough for crowd placement and kickoff jitter.
export function makeRng(seed) {
  let a = seed >>> 0;
  return function next() {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function range(rng, min, max) {
  return min + rng() * (max - min);
}

export function pick(rng, list) {
  return list[Math.floor(rng() * list.length)];
}

// A stable crowd: the same seed always seats the same fans in the same
// shirts, so a screenshot never depends on the clock.
export function makeCrowd(rng, count) {
  const shirts = ['#ffd75e', '#ff8a7a', '#6db7ff', '#ffffff', '#9be08a', '#e08ad8'];
  const crowd = [];
  for (let i = 0; i < count; i += 1) {
    crowd.push({
      shirt: pick(rng, shirts),
      bob: range(rng, 0, Math.PI * 2), // phase of the bounce
      speed: range(rng, 5, 9), // bounce speed
      amp: range(rng, 2, 5), // bounce height
    });
  }
  return crowd;
}
