import { randInt, makeOptions } from './options.js';

// Division — always exact (built from a product).
const RANGES = { mudah: [[1, 5], [1, 10]], sederhana: [[2, 10], [2, 10]], sukar: [[3, 12], [4, 12]] };

export default {
  id: 'bahagi',
  generate(level) {
    const [rd, rq] = RANGES[level] || RANGES.mudah;
    const d = randInt(...rd), q = randInt(...rq);
    const n = d * q;
    const cands = [q + 1, q - 1, d, q * 2, Math.round(n / (d + 1)), q + 2];
    return { key: `${n}/${d}`, text: `${n} ÷ ${d} = ?`, answer: q, options: makeOptions(q, cands, 4, { allowZero: false }) };
  },
};
