import { pick } from './options.js';
import sifir from './sifir.js';
import bahagi from './bahagi.js';
import tambahtolak from './tambahtolak.js';
import gstk from './gstk.js';
import fstb from './fstb.js';

// Mixed: a random question from every other topic.
const POOL = [sifir, bahagi, tambahtolak, gstk, fstb];

export default {
  id: 'campur',
  generate(level) { return pick(POOL).generate(level); },
};
