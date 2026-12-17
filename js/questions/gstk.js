import { randInt, makeOptions, lcm, gcd } from './options.js';

// GSTK (LCM). Distractors: the plain product, other common multiples, each number's multiples.
const RANGES = { mudah: [2, 6], sederhana: [2, 10], sukar: [4, 15] };

export default {
  id: 'gstk',
  generate(level) {
    const [lo, hi] = RANGES[level] || RANGES.mudah;
    let a = randInt(lo, hi), b = randInt(lo, hi), guard = 0;
    while (a === b && guard++ < 10) b = randInt(lo, hi);
    if (a > b) [a, b] = [b, a];
    const ans = lcm(a, b);
    const cands = [a * b, ans * 2, ans + a, ans + b, ans - a, ans - b, gcd(a, b), b * 2];
    return { key: `lcm${a},${b}`, textKey: 'q_lcm', args: [a, b], answer: ans, options: makeOptions(ans, cands, 4, { allowZero: false }) };
  },
};
