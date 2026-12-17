import { randInt, makeOptions } from './options.js';

// Addition & subtraction. Distractors: off by one, off by ten (place-value slips), wrong operation.
const RANGES = { mudah: [1, 20], sederhana: [10, 99], sukar: [100, 999] };

export default {
  id: 'tambahtolak',
  generate(level) {
    const [lo, hi] = RANGES[level] || RANGES.mudah;
    let a = randInt(lo, hi), b = randInt(lo, hi);
    const add = Math.random() < 0.5;
    if (!add && b > a) [a, b] = [b, a];
    const ans = add ? a + b : a - b;
    const other = add ? Math.abs(a - b) : a + b;
    const cands = [ans + 10, ans - 10, ans + 1, ans - 1, other, ans + 100, ans - 100].filter((v) => level === 'sukar' || Math.abs(v - ans) < 100 || v === other);
    return { key: `${a}${add ? '+' : '-'}${b}`, text: `${a} ${add ? '+' : '−'} ${b} = ?`, answer: ans, options: makeOptions(ans, cands) };
  },
};
