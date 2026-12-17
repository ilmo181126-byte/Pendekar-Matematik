// Debug panel (?debug=1): FPS counter, quality level, fill energy, trigger each special, force KO.
import { SPECIALS } from '../specials/index.js';

export class Debug {
  constructor(app) {
    this.app = app;
    const el = document.getElementById('debug');
    el.classList.remove('hidden');
    el.innerHTML = `<div class="fps">FPS --</div><div class="ql"></div>
      <button data-a="e0">⚡ P1 energy</button><button data-a="e1">⚡ P2 energy</button>
      ${Object.keys(SPECIALS).map((k) => `<button data-a="s:${k}">✨ ${k}</button>`).join('')}
      <button data-a="ko0">💥 KO → P1 wins</button><button data-a="ko1">💥 KO → P2 wins</button>`;
    this.fpsEl = el.querySelector('.fps'); this.qEl = el.querySelector('.ql');
    el.addEventListener('click', (e) => {
      const a = e.target.closest('button')?.dataset.a;
      if (!a) return;
      const g = app.game;
      if (a[0] === 'e' && g) this.fill(+a[1]);
      if (a.startsWith('s:') && g) app.hud.presenter.debugSpecial(a.slice(2), 0);
      if (a.startsWith('ko') && g) this.ko(+a[2]);
    });
    this.frames = 0; this.t = 0;
  }
  fill(i) {
    const g = this.app.game;
    if (g.debugFill) g.debugFill(i);
    else if (g.match) g.apply(g.match.fillEnergy(i));
  }
  ko(w) {
    const g = this.app.game;
    if (g.debugKo) g.debugKo(w);
    else if (g.match) g.apply(g.match.forceEnd(w, 'ko'));
  }
  update(dt) {
    this.frames++; this.t += dt;
    if (this.t >= 0.5) {
      this.fpsEl.textContent = `FPS ${(this.frames / this.t).toFixed(0)}`;
      this.qEl.textContent = `Q: ${this.app.gr.setting}/${this.app.gr.level}`;
      this.frames = 0; this.t = 0;
    }
  }
}
