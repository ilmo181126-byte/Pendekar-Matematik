// Topic registry. To add a topic: create a file exporting { id, generate(level) } and add one line here
// (plus `t_<id>` in both language files).
import { CONFIG } from '../config.js';
import { t } from '../lang/index.js';
import sifir from './sifir.js';
import bahagi from './bahagi.js';
import tambahtolak from './tambahtolak.js';
import gstk from './gstk.js';
import fstb from './fstb.js';
import campur from './campur.js';

export const TOPICS = [sifir, bahagi, tambahtolak, gstk, fstb, campur];
export const LEVELS = ['mudah', 'sederhana', 'sukar'];

/** One question stream per player: remembers recent questions so none repeat within `historySize`. */
export class QuestionStream {
  constructor(topicId, level) {
    this.topic = TOPICS.find((x) => x.id === topicId) || sifir;
    this.level = level;
    this.history = [];
    this.count = 0;
  }
  next() {
    let q, guard = 0;
    do { q = this.topic.generate(this.level); } while (this.history.includes(q.key) && guard++ < 40);
    this.history.push(q.key);
    if (this.history.length > CONFIG.historySize) this.history.shift();
    this.count++;
    q.number = this.count;
    return q;
  }
}

/** Localised question text. */
export const questionText = (q) => (q.textKey ? t(q.textKey, ...q.args) : q.text);
