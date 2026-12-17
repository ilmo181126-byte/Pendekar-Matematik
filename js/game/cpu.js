// Computer opponent: answers after a random delay with level-based accuracy; uses its special as soon as it's ready.
import { CONFIG } from '../config.js';

export class CpuPlayer {
  constructor(level, panel) {
    this.cfg = CONFIG.cpu[level] || CONFIG.cpu.mudah;
    this.panel = panel;   // PlayerPanel it "presses"
    this.timer = this._delay();
  }
  _delay() { return (this.cfg.minMs + Math.random() * (this.cfg.maxMs - this.cfg.minMs)) / 1000; }

  update(dt) {
    const p = this.panel;
    if (!p.question || p.isLocked()) return;
    if (p.specialReady) { p.pressSpecial(); return; }
    this.timer -= dt;
    if (this.timer > 0) return;
    this.timer = this._delay();
    const q = p.question;
    const right = Math.random() < this.cfg.accuracy;
    let idx = q.options.indexOf(q.answer);
    if (!right) {
      const wrongs = q.options.map((_, k) => k).filter((k) => k !== idx);
      idx = wrongs[Math.floor(Math.random() * wrongs.length)];
    }
    p.pressOption(idx);
  }
}
