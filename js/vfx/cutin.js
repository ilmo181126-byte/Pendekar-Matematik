// Anime special-move cut-in: face close-up over a stripe in the fighter's colour, speed lines, sliding move name.
export class CutIn {
  constructor(root) { this.root = root; }

  /** side: 0 = Player 1 (slides from left), 1 = Player 2 (from right). Resolves when finished. */
  play({ portrait, color, color2, name, side = 0, duration = 1.25 }) {
    return new Promise((resolve) => {
      const el = document.createElement('div');
      el.className = 'cutin ' + (side ? 'from-right' : 'from-left');
      el.style.setProperty('--c1', color);
      el.style.setProperty('--c2', color2 || color);
      el.style.setProperty('--dur', duration + 's');
      el.innerHTML = `
        <div class="cutin-dim"></div>
        <div class="cutin-band">
          <div class="cutin-lines"></div>
          <div class="cutin-face"><img alt=""></div>
          <div class="cutin-name"></div>
        </div>`;
      el.querySelector('img').src = portrait || '';
      el.querySelector('.cutin-name').textContent = name;
      // speed lines
      const lines = el.querySelector('.cutin-lines');
      for (let i = 0; i < 16; i++) {
        const l = document.createElement('i');
        l.style.top = Math.random() * 100 + '%';
        l.style.animationDelay = (Math.random() * 0.3).toFixed(2) + 's';
        l.style.width = 20 + Math.random() * 40 + '%';
        lines.appendChild(l);
      }
      this.root.appendChild(el);
      setTimeout(() => { el.remove(); resolve(); }, duration * 1000);
    });
  }
}
