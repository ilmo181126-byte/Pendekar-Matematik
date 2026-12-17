// Keyboard input. One device: P1 Q W / A S + E, P2 O P / K L + I. Online: 1 2 3 4 + Space.
const LOCAL = [
  { keys: ['KeyQ', 'KeyW', 'KeyA', 'KeyS'], special: 'KeyE' },
  { keys: ['KeyO', 'KeyP', 'KeyK', 'KeyL'], special: 'KeyI' },
];
const ONLINE = { keys: ['Digit1', 'Digit2', 'Digit3', 'Digit4'], alt: ['Numpad1', 'Numpad2', 'Numpad3', 'Numpad4'], special: 'Space' };

export class KeyboardInput {
  constructor() {
    this.panels = [null, null];
    this.online = false;
    this.enabled = false;
    window.addEventListener('keydown', (e) => this._onKey(e));
  }
  bindLocal(p1, p2) { this.panels = [p1, p2]; this.online = false; this.enabled = true; }
  bindOnline(panel) { this.panels = [panel, null]; this.online = true; this.enabled = true; }
  disable() { this.enabled = false; }

  _onKey(e) {
    if (!this.enabled || e.repeat) return;
    if (e.target && (e.target.tagName === 'INPUT' || e.target.tagName === 'TEXTAREA')) return;
    if (this.online) {
      const p = this.panels[0];
      let k = ONLINE.keys.indexOf(e.code);
      if (k < 0) k = ONLINE.alt.indexOf(e.code);
      if (k >= 0) { p?.pressOption(k); e.preventDefault(); }
      else if (e.code === ONLINE.special) { p?.pressSpecial(); e.preventDefault(); }
      return;
    }
    LOCAL.forEach((map, i) => {
      const p = this.panels[i];
      if (!p || p.isCpu) return;
      const k = map.keys.indexOf(e.code);
      if (k >= 0) { p.pressOption(k); e.preventDefault(); }
      else if (e.code === map.special) { p.pressSpecial(); e.preventDefault(); }
    });
  }
}
