// Runs animation actions one after another so moves never overlap awkwardly.
// An action is an async function (ctx) => Promise. Time inside actions uses the game clock (pausable).
export class ActionQueue {
  constructor() { this.items = []; this.running = false; this.onIdle = null; this.generation = 0; }

  push(fn, label = '') { this.items.push({ fn, label }); this._run(); }
  get busy() { return this.running || this.items.length > 0; }
  get length() { return this.items.length; }

  clear() { this.items.length = 0; this.generation++; this.running = false; }

  async _run() {
    if (this.running) return;
    this.running = true;
    const gen = this.generation;
    while (this.items.length && gen === this.generation) {
      const { fn, label } = this.items.shift();
      try { await fn(); } catch (e) { console.error('Action failed:', label, e); }
    }
    if (gen === this.generation) {
      this.running = false;
      if (this.onIdle) this.onIdle();
    }
  }
}
