// Expressive anime faces drawn on a canvas: focus, attack, hurt (> <), happy (^ ^), dizzy (@ @), blink.
import * as THREE from 'three';
import { makeCanvas } from '../render/textures.js';

const S = 256;

export class Face {
  constructor(def) {
    this.def = def;
    this.canvas = makeCanvas(S, S);
    this.g = this.canvas.getContext('2d');
    this.texture = new THREE.CanvasTexture(this.canvas);
    this.texture.colorSpace = THREE.SRGBColorSpace;
    this.expr = 'focus';
    this.blinking = false;
    this.blinkTimer = 2 + Math.random() * 3;
    this.dizzyAngle = 0;
    this.skinHex = '#' + new THREE.Color(def.skin).getHexString();
    this.draw();
  }

  set(expr) {
    if (expr === this.expr) return;
    this.expr = expr;
    this.draw();
  }

  update(dt) {
    this.blinkTimer -= dt;
    if (!this.blinking && this.blinkTimer <= 0 && (this.expr === 'focus' || this.expr === 'neutral' || this.expr === 'attack')) {
      this.blinking = true; this.blinkTimer = 0.12; this.draw();
    } else if (this.blinking && this.blinkTimer <= 0) {
      this.blinking = false; this.blinkTimer = 2 + Math.random() * 3.5; this.draw();
    }
    if (this.expr === 'dizzy') { this.dizzyAngle += dt * 6; this.draw(); }
  }

  draw() {
    const g = this.g;
    g.clearRect(0, 0, S, S);
    const e = this.blinking ? 'blink' : this.expr;
    const L = { x: S * 0.33, y: S * 0.53 }, R = { x: S * 0.67, y: S * 0.53 };
    // blush
    g.fillStyle = 'rgba(255,110,130,0.35)';
    [[S * 0.22, S * 0.7], [S * 0.78, S * 0.7]].forEach(([x, y]) => { g.beginPath(); g.ellipse(x, y, 20, 10, 0, 0, Math.PI * 2); g.fill(); });
    g.lineCap = 'round'; g.lineJoin = 'round';
    const ink = '#2a1622';

    const eyeOpen = (p, mirror, squint = 0) => {
      const w = 26, h = 34 * (1 - squint * 0.45);
      g.save(); g.translate(p.x, p.y);
      // sclera
      g.fillStyle = '#ffffff';
      g.beginPath(); g.ellipse(0, 2, w, h, 0, 0, Math.PI * 2); g.fill();
      // iris with gradient
      const grd = g.createLinearGradient(0, -h, 0, h);
      grd.addColorStop(0, '#120a10'); grd.addColorStop(0.45, this.def.eyes); grd.addColorStop(1, '#f6e0a0');
      g.fillStyle = grd;
      g.beginPath(); g.ellipse(mirror * 2, 4, w * 0.78, h * 0.86, 0, 0, Math.PI * 2); g.fill();
      g.fillStyle = '#100810';
      g.beginPath(); g.ellipse(mirror * 2, 6, w * 0.36, h * 0.42, 0, 0, Math.PI * 2); g.fill();
      // highlights
      g.fillStyle = '#ffffff';
      g.beginPath(); g.ellipse(-mirror * 7 + mirror * 2, -h * 0.35, 8, 10, 0, 0, Math.PI * 2); g.fill();
      g.beginPath(); g.arc(mirror * 10, h * 0.35, 4, 0, Math.PI * 2); g.fill();
      // upper lash line
      g.strokeStyle = ink; g.lineWidth = 7;
      g.beginPath(); g.ellipse(0, 2, w + 1, h + 1, 0, Math.PI * 1.08, Math.PI * 1.92); g.stroke();
      if (squint > 0) {
        g.fillStyle = this.skinHex;
        g.beginPath(); g.rect(-w - 4, -h - 12, w * 2 + 8, 12 + h * squint * 0.6); g.fill();
        g.lineWidth = 6; g.beginPath(); g.moveTo(-w - 2, -h + h * squint * 0.6); g.lineTo(w + 2, -h + h * squint * 0.6 - mirror * 6); g.stroke();
      }
      // lash flick
      g.lineWidth = 5; g.beginPath(); g.moveTo(mirror * (w - 2), -h * 0.5); g.lineTo(mirror * (w + 8), -h * 0.75); g.stroke();
      g.restore();
    };
    const brow = (p, mirror, angle, lift = 0) => {
      g.save(); g.translate(p.x, p.y - 52 - lift); g.rotate(mirror * angle);
      g.strokeStyle = ink; g.lineWidth = 7;
      g.beginPath(); g.moveTo(-18, 0); g.quadraticCurveTo(0, -6, 18, 0); g.stroke();
      g.restore();
    };
    const mouth = (kind) => {
      const x = S / 2, y = S * 0.79;
      g.strokeStyle = ink; g.lineWidth = 5; g.fillStyle = '#9b2638';
      if (kind === 'smile') { g.beginPath(); g.arc(x, y - 8, 12, 0.2 * Math.PI, 0.8 * Math.PI); g.stroke(); }
      else if (kind === 'line') { g.beginPath(); g.moveTo(x - 10, y); g.quadraticCurveTo(x, y + 3, x + 10, y); g.stroke(); }
      else if (kind === 'shout') {
        g.beginPath(); g.moveTo(x - 16, y - 8); g.lineTo(x + 16, y - 8); g.quadraticCurveTo(x + 12, y + 18, x, y + 18); g.quadraticCurveTo(x - 12, y + 18, x - 16, y - 8); g.fill(); g.stroke();
        g.fillStyle = '#ff8a9a'; g.beginPath(); g.ellipse(x, y + 10, 8, 5, 0, 0, Math.PI * 2); g.fill();
        g.fillStyle = '#fff'; g.fillRect(x - 13, y - 7, 26, 5);
      } else if (kind === 'grin') {
        g.beginPath(); g.moveTo(x - 20, y - 10); g.quadraticCurveTo(x, y - 4, x + 20, y - 10); g.quadraticCurveTo(x, y + 22, x - 20, y - 10); g.fill(); g.stroke();
        g.fillStyle = '#ff8a9a'; g.beginPath(); g.ellipse(x, y + 5, 9, 5, 0, 0, Math.PI * 2); g.fill();
      } else if (kind === 'wavy') {
        g.beginPath(); g.moveTo(x - 18, y);
        for (let i = 1; i <= 6; i++) g.lineTo(x - 18 + i * 6, y + (i % 2 ? -5 : 5));
        g.stroke();
      } else if (kind === 'ouch') {
        g.beginPath(); g.ellipse(x, y + 2, 9, 11, 0, 0, Math.PI * 2); g.fill(); g.stroke();
      }
    };
    const chevron = (p, mirror) => {
      g.strokeStyle = ink; g.lineWidth = 9;
      g.beginPath(); g.moveTo(p.x - mirror * 20, p.y - 20); g.lineTo(p.x + mirror * 14, p.y); g.lineTo(p.x - mirror * 20, p.y + 20); g.stroke();
    };
    const arcEye = (p) => {
      g.strokeStyle = ink; g.lineWidth = 9;
      g.beginPath(); g.arc(p.x, p.y + 10, 20, Math.PI * 1.1, Math.PI * 1.9); g.stroke();
    };
    const closed = (p) => {
      g.strokeStyle = ink; g.lineWidth = 7;
      g.beginPath(); g.arc(p.x, p.y - 6, 22, Math.PI * 0.15, Math.PI * 0.85); g.stroke();
    };
    const spiral = (p) => {
      g.strokeStyle = ink; g.lineWidth = 5;
      g.beginPath();
      for (let a = 0; a < Math.PI * 5; a += 0.2) {
        const r = 2 + a * 1.6, ang = a + this.dizzyAngle;
        g.lineTo(p.x + Math.cos(ang) * r, p.y + Math.sin(ang) * r);
      }
      g.stroke();
    };

    switch (e) {
      case 'attack':
        eyeOpen(L, -1, 0.35); eyeOpen(R, 1, 0.35); brow(L, -1, -0.45, -8); brow(R, 1, -0.45, -8); mouth('shout'); break;
      case 'hurt':
        chevron(L, -1); chevron(R, 1); brow(L, -1, 0.3, 4); brow(R, 1, 0.3, 4); mouth('ouch'); break;
      case 'happy':
        arcEye(L); arcEye(R); brow(L, -1, 0.1, 6); brow(R, 1, 0.1, 6); mouth('grin'); break;
      case 'dizzy':
        spiral(L); spiral(R); mouth('wavy'); break;
      case 'blink':
        closed(L); closed(R); brow(L, -1, -0.2); brow(R, 1, -0.2); mouth('line'); break;
      case 'neutral':
        eyeOpen(L, -1); eyeOpen(R, 1); brow(L, -1, 0.05, 4); brow(R, 1, 0.05, 4); mouth('smile'); break;
      default: // focus
        eyeOpen(L, -1, 0.12); eyeOpen(R, 1, 0.12); brow(L, -1, -0.25); brow(R, 1, -0.25); mouth('line');
    }
    this.texture.needsUpdate = true;
  }
}
