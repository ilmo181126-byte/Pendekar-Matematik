import { randInt, makeOptions } from './options.js';

// Times tables. Distractors: neighbouring multiples of either factor.
const RANGES = { mudah: [[1, 5], [1, 10]], sederhana: [[2, 10], [2, 10]], sukar: [[6, 12], [3, 12]] };

export default {
  id: 'sifir',
  generate(level) {
    const [ra, rb] = RANGES[level] || RANGES.mudah;
    let a = randInt(...ra), b = randInt(...rb);
    if (Math.random() < 0.5) [a, b] = [b, a];
    const ans = a * b;
    const cands = [a * (b + 1), a * (b - 1), (a + 1) * b, (a - 1) * b, a + b, ans + a, ans - b];
    return { key: `${a}x${b}`, text: `${a} × ${b} = ?`, answer: ans, options: makeOptions(ans, cands, 4, { allowZero: false }) };
  },
};
