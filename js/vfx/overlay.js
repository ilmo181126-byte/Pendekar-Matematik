// DOM overlay effects: floating damage numbers, big centre text ("SPECIAL HIT!", "K.O.!"), screen flash/dim.
import * as THREE from 'three';

const _v = new THREE.Vector3();

export class Overlay {
  constructor(layer) {
    this.layer = layer;     // absolutely positioned container over the canvas
    this.center = document.getElementById('center-fx');
    this.flashEl = document.getElementById('screen-flash');
    this.dimEl = document.getElementById('screen-dim');
  }

  project(pos, camera) {
    _v.copy(pos).project(camera);
    return { x: (_v.x * 0.5 + 0.5) * window.innerWidth, y: (-_v.y * 0.5 + 0.5) * window.innerHeight };
  }

  damage(pos, camera, text, { color = '#ffffff', big = false } = {}) {
    const p = this.project(pos, camera);
    const el = document.createElement('div');
    el.className = 'dmg-num' + (big ? ' big' : '');
    el.textContent = text;
    el.style.left = p.x + 'px'; el.style.top = p.y + 'px';
    el.style.setProperty('--c', color);
    el.style.setProperty('--dx', (Math.random() < 0.5 ? -1 : 1) * (30 + Math.random() * 40) + 'px');
    this.layer.appendChild(el);
    setTimeout(() => el.remove(), 1300);
  }

  /** Big bouncy centre text. kind: 'special' | 'ko' | 'count' | 'fight' | 'clash' | 'result' */
  bigText(text, { kind = 'special', color = '#ffd23f', color2 = '#ff7a00', sub = '', dur = 1400 } = {}) {
    const el = document.createElement('div');
    el.className = 'big-text ' + kind;
    el.style.setProperty('--c1', color); el.style.setProperty('--c2', color2);
    el.innerHTML = `<span class="bt-main"></span>${sub ? '<span class="bt-sub"></span>' : ''}`;
    el.querySelector('.bt-main').textContent = text;
    if (sub) el.querySelector('.bt-sub').textContent = sub;
    this.center.appendChild(el);
    setTimeout(() => el.classList.add('out'), dur - 300);
    setTimeout(() => el.remove(), dur);
    return el;
  }

  flash(color = '#ffffff', dur = 160, opacity = 0.8) {
    const el = this.flashEl;
    el.style.transition = 'none';
    el.style.background = color; el.style.opacity = opacity;
    requestAnimationFrame(() => { el.style.transition = `opacity ${dur}ms ease-out`; el.style.opacity = 0; });
  }
  dim(on, amount = 0.45) { this.dimEl.style.opacity = on ? amount : 0; }

  clear() { this.layer.innerHTML = ''; this.center.innerHTML = ''; this.dim(false); }
}
