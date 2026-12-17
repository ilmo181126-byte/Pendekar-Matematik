// Shared helpers + believable wrong-option generator.
export const randInt = (a, b) => a + Math.floor(Math.random() * (b - a + 1));
export const pick = (arr) => arr[Math.floor(Math.random() * arr.length)];
export const shuffle = (arr) => {
  for (let i = arr.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [arr[i], arr[j]] = [arr[j], arr[i]];
  }
  return arr;
};
export const gcd = (a, b) => (b === 0 ? a : gcd(b, a % b));
export const lcm = (a, b) => (a / gcd(a, b)) * b;

/**
 * Build `count` options containing `answer` plus believable distractors.
 * `candidates` are topic-specific near-misses (related multiples, factors, off-by-one-step).
 * Falls back to close numbers. No duplicates, no negatives (unless allowed).
 */
export function makeOptions(answer, candidates = [], count = 4, { allowZero = true, allowNegative = false } = {}) {
  const set = new Set([answer]);
  const ok = (v) => Number.isInteger(v) && v !== answer && (allowNegative || v >= 0) && (allowZero || v !== 0);
  for (const c of shuffle([...candidates])) {
    if (set.size >= count) break;
    if (ok(c)) set.add(c);
  }
  // Close numbers: ±1, ±2, ±10, scaled by magnitude.
  const step = answer >= 50 ? pick([1, 2, 10]) : pick([1, 2]);
  const close = shuffle([answer + 1, answer - 1, answer + 2, answer - 2, answer + step * 3, answer + 10, answer - 10, answer + 5]);
  for (const c of close) {
    if (set.size >= count) break;
    if (ok(c)) set.add(c);
  }
  let guard = 0;
  while (set.size < count && guard++ < 100) {
    const c = answer + randInt(-12, 12);
    if (ok(c)) set.add(c);
  }
  return shuffle([...set]);
}
