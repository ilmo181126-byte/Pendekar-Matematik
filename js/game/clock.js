// Pausable game clock with time scale (for slow motion and hit-stop) and awaitable waits.
export class GameClock {
  constructor() {
    this.time = 0;        // scaled game seconds
    this.scale = 1;
    this.paused = false;
    this.freeze = 0;      // hit-stop seconds remaining (real time)
    this.waits = [];
  }
  /** Advance by real dt seconds; returns scaled dt. */
  step(realDt) {
    if (this.paused) return 0;
    if (this.freeze > 0) { this.freeze -= realDt; return 0; }
    const dt = realDt * this.scale;
    this.time += dt;
    if (this.waits.length) {
      const due = this.waits.filter((w) => w.at <= this.time);
      if (due.length) {
        this.waits = this.waits.filter((w) => w.at > this.time);
        due.forEach((w) => w.resolve());
      }
    }
    return dt;
  }
  wait(sec) { return new Promise((resolve) => this.waits.push({ at: this.time + sec, resolve })); }
  hitStop(frames) { this.freeze = Math.max(this.freeze, frames / 60); }
  cancelWaits() { const w = this.waits; this.waits = []; w.forEach((x) => x.resolve()); }
}
