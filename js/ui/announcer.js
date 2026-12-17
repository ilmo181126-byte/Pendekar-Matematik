// Short pop-in messages in each player's announcement area at the top of the screen.
export class Announcer {
  constructor(els) { this.els = els; }
  /** kind: 'good' | 'bad' | 'hit' | 'clash' | 'ready' | 'info' */
  say(p, text, { kind = 'info', sub = '', dur = 1600 } = {}) {
    const box = this.els[p];
    if (!box) return;
    const el = document.createElement('div');
    el.className = 'ann ' + kind;
    el.innerHTML = '<b></b>' + (sub ? '<small></small>' : '');
    el.querySelector('b').textContent = text;
    if (sub) el.querySelector('small').textContent = sub;
    box.prepend(el);
    while (box.children.length > 3) box.lastChild.remove();
    setTimeout(() => el.classList.add('out'), dur - 300);
    setTimeout(() => el.remove(), dur);
  }
  clear() { this.els.forEach((e) => e && (e.innerHTML = '')); }
}
