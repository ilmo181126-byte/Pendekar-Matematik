import { randInt, makeOptions, gcd, pick } from './options.js';

// FSTB (HCF). Built from a common factor so answers are interesting. Distractors: other factors.
const RANGES = { mudah: { f: [2, 5], m: [1, 5] }, sederhana: { f: [2, 9], m: [2, 7] }, sukar: { f: [3, 12], m: [2, 9] } };

const factors = (n) => { const r = []; for (let i = 1; i <= n; i++) if (n % i === 0) r.push(i); return r; };

export default {
  id: 'fstb',
  generate(level) {
    const R = RANGES[level] || RANGES.mudah;
    const f = randInt(...R.f);
    let m1 = randInt(...R.m), m2 = randInt(...R.m), guard = 0;
    while ((m1 === m2 || gcd(m1, m2) !== 1) && guard++ < 30) m2 = randInt(...R.m);
    let a = f * m1, b = f * m2;
    if (a > b) [a, b] = [b, a];
    const ans = gcd(a, b);
    const cands = [...factors(a), ...factors(b), ans * 2, pick([a, b]) - ans].filter((v) => v !== ans && v <= b);
    return { key: `hcf${a},${b}`, textKey: 'q_hcf', args: [a, b], answer: ans, options: makeOptions(ans, cands, 4, { allowZero: false }) };
  },
};
