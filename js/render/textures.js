// Canvas-drawn textures (no image files needed).
import * as THREE from 'three';

export function makeCanvas(w, h) {
  const c = document.createElement('canvas');
  c.width = w; c.height = h;
  return c;
}

export function canvasTexture(canvas, { repeat = null, srgb = true } = {}) {
  const t = new THREE.CanvasTexture(canvas);
  if (srgb) t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 4;
  if (repeat) { t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(repeat[0], repeat[1]); }
  return t;
}

/** Sprinkle subtle noise speckles over a canvas. */
export function speckle(ctx, w, h, count, alpha = 0.06, light = true, size = 2) {
  for (let i = 0; i < count; i++) {
    const v = light ? 255 : 0;
    ctx.fillStyle = `rgba(${v},${v},${v},${Math.random() * alpha})`;
    const s = Math.random() * size + 0.5;
    ctx.fillRect(Math.random() * w, Math.random() * h, s, s);
  }
}

const cache = new Map();
const cached = (key, fn) => { if (!cache.has(key)) cache.set(key, fn()); return cache.get(key); };

/** Silat mat: blue square, red border band, white centre circle with emblem. */
export function matTexture(opts = {}) {
  const { blue = '#2266c4', red = '#d62f36', line = '#ffffff' } = opts;
  return cached('mat' + blue + red, () => {
    const S = 1024, c = makeCanvas(S, S), g = c.getContext('2d');
    g.fillStyle = red; g.fillRect(0, 0, S, S);
    const b = S * 0.09;
    g.fillStyle = blue; g.fillRect(b, b, S - 2 * b, S - 2 * b);
    // soft foam panels
    g.strokeStyle = 'rgba(0,0,0,0.10)'; g.lineWidth = 3;
    for (let i = 1; i < 4; i++) { const p = b + ((S - 2 * b) * i) / 4; g.beginPath(); g.moveTo(p, b); g.lineTo(p, S - b); g.moveTo(b, p); g.lineTo(S - b, p); g.stroke(); }
    // inner white line
    g.strokeStyle = line; g.lineWidth = 8; g.strokeRect(b + 4, b + 4, S - 2 * b - 8, S - 2 * b - 8);
    // centre circle
    g.lineWidth = 10; g.beginPath(); g.arc(S / 2, S / 2, S * 0.18, 0, Math.PI * 2); g.stroke();
    // emblem: 8-point star + crescent motif
    g.save(); g.translate(S / 2, S / 2);
    g.fillStyle = 'rgba(255,255,255,0.9)';
    g.beginPath();
    for (let i = 0; i < 16; i++) {
      const r = i % 2 ? S * 0.045 : S * 0.095, a = (i / 16) * Math.PI * 2;
      g.lineTo(Math.cos(a) * r, Math.sin(a) * r);
    }
    g.closePath(); g.fill();
    g.fillStyle = blue; g.beginPath(); g.arc(0, 0, S * 0.035, 0, Math.PI * 2); g.fill();
    g.restore();
    speckle(g, S, S, 9000, 0.07, true, 2.5);
    speckle(g, S, S, 6000, 0.06, false, 2.5);
    // subtle wear gradient
    const grd = g.createRadialGradient(S / 2, S / 2, S * 0.1, S / 2, S / 2, S * 0.7);
    grd.addColorStop(0, 'rgba(255,255,255,0.06)'); grd.addColorStop(1, 'rgba(0,0,0,0.12)');
    g.fillStyle = grd; g.fillRect(0, 0, S, S);
    return canvasTexture(c);
  });
}

/** Mown grass with stripes. */
export function grassTexture(base = '#5cae4a', alt = '#4f9c3f') {
  return cached('grass' + base, () => {
    const S = 512, c = makeCanvas(S, S), g = c.getContext('2d');
    for (let i = 0; i < 8; i++) { g.fillStyle = i % 2 ? base : alt; g.fillRect((i * S) / 8, 0, S / 8, S); }
    for (let i = 0; i < 5000; i++) {
      const x = Math.random() * S, y = Math.random() * S;
      g.strokeStyle = Math.random() < 0.5 ? 'rgba(255,255,200,0.07)' : 'rgba(0,40,0,0.08)';
      g.beginPath(); g.moveTo(x, y); g.lineTo(x + (Math.random() - 0.5) * 3, y - 4 - Math.random() * 5); g.stroke();
    }
    return canvasTexture(c, { repeat: [10, 10] });
  });
}

/** Plain-ish ground (dirt/sand) noise. */
export function groundTexture(base = '#c9a36b', key = 'ground') {
  return cached(key + base, () => {
    const S = 256, c = makeCanvas(S, S), g = c.getContext('2d');
    g.fillStyle = base; g.fillRect(0, 0, S, S);
    speckle(g, S, S, 4000, 0.12, true, 3); speckle(g, S, S, 4000, 0.12, false, 3);
    return canvasTexture(c, { repeat: [12, 12] });
  });
}

/** Wood planks. */
export function woodTexture(base = '#9a6a3c', key = 'wood') {
  return cached(key + base, () => {
    const W = 256, H = 256, c = makeCanvas(W, H), g = c.getContext('2d');
    g.fillStyle = base; g.fillRect(0, 0, W, H);
    const planks = 6;
    for (let p = 0; p < planks; p++) {
      const y = (p * H) / planks;
      g.fillStyle = `rgba(${p % 2 ? 255 : 0},${p % 2 ? 230 : 0},${p % 2 ? 200 : 0},0.06)`;
      g.fillRect(0, y, W, H / planks);
      g.strokeStyle = 'rgba(40,20,5,0.45)'; g.lineWidth = 2;
      g.beginPath(); g.moveTo(0, y); g.lineTo(W, y); g.stroke();
      for (let k = 0; k < 7; k++) {
        g.strokeStyle = 'rgba(60,30,10,0.15)'; g.lineWidth = 1;
        g.beginPath();
        const yy = y + Math.random() * (H / planks);
        g.moveTo(0, yy);
        for (let x = 0; x <= W; x += 16) g.lineTo(x, yy + Math.sin(x * 0.05 + k) * 2);
        g.stroke();
      }
    }
    speckle(g, W, H, 1500, 0.1, false, 2);
    return canvasTexture(c, { repeat: [1, 1] });
  });
}

/** Painted wall / stand surface. */
export function wallTexture(base = '#e8d6b0', key = 'wall') {
  return cached(key + base, () => {
    const S = 256, c = makeCanvas(S, S), g = c.getContext('2d');
    g.fillStyle = base; g.fillRect(0, 0, S, S);
    speckle(g, S, S, 3000, 0.08, false, 3); speckle(g, S, S, 2000, 0.1, true, 3);
    g.strokeStyle = 'rgba(0,0,0,0.12)'; g.lineWidth = 2;
    for (let y = 0; y < S; y += 64) { g.beginPath(); g.moveTo(0, y); g.lineTo(S, y); g.stroke(); }
    return canvasTexture(c, { repeat: [4, 1] });
  });
}

/** Leafy canopy noise. */
export function leafTexture(base = '#4d9a3a', key = 'leaf') {
  return cached(key + base, () => {
    const S = 128, c = makeCanvas(S, S), g = c.getContext('2d');
    g.fillStyle = base; g.fillRect(0, 0, S, S);
    for (let i = 0; i < 400; i++) {
      g.fillStyle = Math.random() < 0.5 ? 'rgba(255,255,180,0.10)' : 'rgba(0,30,0,0.14)';
      g.beginPath(); g.ellipse(Math.random() * S, Math.random() * S, 4, 2, Math.random() * 3, 0, Math.PI * 2); g.fill();
    }
    return canvasTexture(c);
  });
}

/** Cloth folds for the baju silat: soft vertical fold shading + speckle. */
export function clothTexture(base = '#1d1d26', key = 'cloth') {
  return cached(key + base, () => {
    const W = 256, H = 256, c = makeCanvas(W, H), g = c.getContext('2d');
    g.fillStyle = base; g.fillRect(0, 0, W, H);
    for (let i = 0; i < 9; i++) {
      const x = Math.random() * W;
      const grd = g.createLinearGradient(x - 10, 0, x + 10, 0);
      grd.addColorStop(0, 'rgba(255,255,255,0)'); grd.addColorStop(0.5, 'rgba(255,255,255,0.07)'); grd.addColorStop(1, 'rgba(255,255,255,0)');
      g.fillStyle = grd; g.fillRect(x - 10, 0, 20, H);
      g.strokeStyle = 'rgba(0,0,0,0.25)'; g.lineWidth = 1.5;
      g.beginPath(); g.moveTo(x + 6, H * Math.random() * 0.3); g.quadraticCurveTo(x + 12, H * 0.5, x + 4, H); g.stroke();
    }
    speckle(g, W, H, 2500, 0.05, true, 2);
    return canvasTexture(c);
  });
}

/** Soft round sprite (used for glows, blob shadows). */
export function radialTexture(inner = 'rgba(255,255,255,1)', outer = 'rgba(255,255,255,0)', key = 'radial') {
  return cached(key + inner + outer, () => {
    const S = 128, c = makeCanvas(S, S), g = c.getContext('2d');
    const grd = g.createRadialGradient(S / 2, S / 2, 0, S / 2, S / 2, S / 2);
    grd.addColorStop(0, inner); grd.addColorStop(1, outer);
    g.fillStyle = grd; g.fillRect(0, 0, S, S);
    return canvasTexture(c, { srgb: false });
  });
}

/** Jalur Gemilang: 14 red/white stripes, blue canton, yellow crescent and 14-point star. */
export function flagTexture() {
  return cached('flag', () => {
    const W = 512, H = 256, c = makeCanvas(W, H), g = c.getContext('2d');
    for (let i = 0; i < 14; i++) { g.fillStyle = i % 2 ? '#ffffff' : '#cc0001'; g.fillRect(0, (i * H) / 14, W, H / 14 + 1); }
    const cw = W / 2, ch = (H / 14) * 8;
    g.fillStyle = '#010066'; g.fillRect(0, 0, cw, ch);
    const cy = ch / 2, cx = cw * 0.36, r = ch * 0.4;
    g.fillStyle = '#ffcc00';
    g.beginPath(); g.arc(cx, cy, r, 0, Math.PI * 2); g.fill();
    g.fillStyle = '#010066';
    g.beginPath(); g.arc(cx + r * 0.25, cy, r * 0.85, 0, Math.PI * 2); g.fill();
    g.fillStyle = '#ffcc00';
    const sx = cx + r * 1.05, sr = r * 0.62;
    g.beginPath();
    for (let i = 0; i < 28; i++) {
      const a = -Math.PI / 2 + (i / 28) * Math.PI * 2, rr = i % 2 ? sr * 0.45 : sr;
      g.lineTo(sx + Math.cos(a) * rr, cy + Math.sin(a) * rr);
    }
    g.closePath(); g.fill();
    return canvasTexture(c);
  });
}
