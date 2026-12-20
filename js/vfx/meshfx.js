// Pooled mesh effects: shockwave rings, flash spheres, domes, glows, ground decals.
import * as THREE from 'three';
import { makeCanvas, radialTexture } from '../render/textures.js';

function ringTexture() {
  const S = 256, c = makeCanvas(S, S), g = c.getContext('2d');
  const grd = g.createRadialGradient(S / 2, S / 2, S * 0.28, S / 2, S / 2, S / 2);
  grd.addColorStop(0, 'rgba(255,255,255,0)'); grd.addColorStop(0.55, 'rgba(255,255,255,1)'); grd.addColorStop(0.7, 'rgba(255,255,255,0.5)'); grd.addColorStop(1, 'rgba(255,255,255,0)');
  g.fillStyle = grd; g.fillRect(0, 0, S, S);
  return new THREE.CanvasTexture(c);
}

// Crack pattern shared by the dark crack decal and its glowing twin, so the glow lines up with the cracks.
// Each line: points in decal units (-0.5..0.5, x right, y up) with a stroke width per segment.
let crackLines = null;
export function getCrackLines() {
  if (crackLines) return crackLines;
  crackLines = [];
  for (let i = 0; i < 9; i++) {
    let a = (i / 9) * Math.PI * 2 + Math.random() * 0.4, x = 0, y = 0, w = 7;
    const pts = [[0, 0, w]];
    for (let k = 0; k < 6; k++) {
      a += (Math.random() - 0.5) * 0.8;
      x += Math.cos(a) * 0.07; y += Math.sin(a) * 0.07;
      w *= 0.75; pts.push([x, y, w]);
    }
    crackLines.push(pts);
  }
  return crackLines;
}

function strokeCracks(g, S, style, widthScale = 1) {
  g.strokeStyle = style; g.lineCap = 'round'; g.lineJoin = 'round';
  for (const pts of getCrackLines()) {
    for (let k = 1; k < pts.length; k++) {
      g.lineWidth = Math.max(1, pts[k - 1][2] * 0.75 * widthScale);
      g.beginPath();
      g.moveTo(pts[k - 1][0] * S, -pts[k - 1][1] * S);
      g.lineTo(pts[k][0] * S, -pts[k][1] * S);
      g.stroke();
    }
  }
}

// One long jagged crack (with a few short side branches) for crack lines that race across the floor.
// Points in strip units: x 0..1 along the strip, y -0.5..0.5 across it, with a stroke width.
let stripLine = null;
function getStripLine() {
  if (stripLine) return stripLine;
  const main = [];
  let y = 0;
  for (let i = 0; i <= 18; i++) {
    const x = 0.01 + (i / 18) * 0.98;
    y = Math.max(-0.2, Math.min(0.2, y + (Math.random() - 0.5) * 0.22));
    main.push([x, i === 0 || i === 18 ? y * 0.5 : y, 7.5 - 3.5 * (i / 18)]);
  }
  const branches = [];
  for (let b = 0; b < 7; b++) {
    const i = 2 + ((Math.random() * 15) | 0), [x0, y0] = main[i];
    const up = Math.random() < 0.5 ? 1 : -1;
    const pts = [[x0, y0, 3.5]];
    let x = x0, yy = y0;
    for (let k = 0; k < 3; k++) { x += 0.012 + Math.random() * 0.018; yy += up * (0.05 + Math.random() * 0.06); pts.push([x, Math.max(-0.42, Math.min(0.42, yy)), 3 - k * 0.8]); }
    branches.push(pts);
  }
  stripLine = [main, ...branches];
  return stripLine;
}

function strokeStrip(g, W, H, style, widthScale = 1) {
  g.strokeStyle = style; g.lineCap = 'round'; g.lineJoin = 'round';
  for (const pts of getStripLine()) {
    for (let k = 1; k < pts.length; k++) {
      g.lineWidth = Math.max(1, pts[k - 1][2] * widthScale);
      g.beginPath();
      g.moveTo(pts[k - 1][0] * W, (0.5 - pts[k - 1][1]) * H);
      g.lineTo(pts[k][0] * W, (0.5 - pts[k][1]) * H);
      g.stroke();
    }
  }
}

function stripTexture(glow) {
  const W = 512, H = 64, c = makeCanvas(W, H), g = c.getContext('2d');
  if (glow) {
    g.shadowColor = 'rgba(255,255,255,1)'; g.shadowBlur = 8;
    strokeStrip(g, W, H, 'rgba(255,255,255,0.25)', 2.2);
    g.shadowBlur = 3;
    strokeStrip(g, W, H, 'rgba(255,255,255,1)', 0.7);
  } else {
    strokeStrip(g, W, H, 'rgba(15,10,25,0.85)');
  }
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

function decalTexture(kind) {
  const S = 256, c = makeCanvas(S, S), g = c.getContext('2d');
  g.translate(S / 2, S / 2);
  if (kind === 'scorch') {
    const grd = g.createRadialGradient(0, 0, 0, 0, 0, S / 2);
    grd.addColorStop(0, 'rgba(20,10,5,0.85)'); grd.addColorStop(0.5, 'rgba(30,15,5,0.5)'); grd.addColorStop(1, 'rgba(0,0,0,0)');
    g.fillStyle = grd; g.beginPath(); g.arc(0, 0, S / 2, 0, Math.PI * 2); g.fill();
    for (let i = 0; i < 18; i++) {
      const a = Math.random() * Math.PI * 2, r = S * (0.25 + Math.random() * 0.22);
      g.fillStyle = 'rgba(15,8,2,0.5)';
      g.beginPath(); g.ellipse(Math.cos(a) * r * 0.6, Math.sin(a) * r * 0.6, r * 0.35, 6, a, 0, Math.PI * 2); g.fill();
    }
  } else if (kind === 'crackGlow') {
    // glowing twin of the crack: soft halo + bright core along the same lines (drawn additively)
    g.shadowColor = 'rgba(255,255,255,1)'; g.shadowBlur = 8;
    strokeCracks(g, S, 'rgba(255,255,255,0.22)', 2.4);
    g.shadowBlur = 3;
    strokeCracks(g, S, 'rgba(255,255,255,1)', 0.85);
    g.shadowBlur = 0;
    const grd = g.createRadialGradient(0, 0, 0, 0, 0, S * 0.1);
    grd.addColorStop(0, 'rgba(255,255,255,0.55)'); grd.addColorStop(1, 'rgba(255,255,255,0)');
    g.fillStyle = grd; g.fillRect(-S / 2, -S / 2, S, S);
  } else {
    strokeCracks(g, S, 'rgba(15,10,25,0.85)');
    const grd = g.createRadialGradient(0, 0, 0, 0, 0, S * 0.2);
    grd.addColorStop(0, 'rgba(0,0,0,0.5)'); grd.addColorStop(1, 'rgba(0,0,0,0)');
    g.fillStyle = grd; g.fillRect(-S / 2, -S / 2, S, S);
  }
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

/** Show the first fraction p of a crack strip: the strip grows in length and its texture is cut, not squeezed. */
function setReveal(m, p) {
  const f = m.userData.fx, uv = m.geometry.attributes.uv;
  p = Math.max(0.001, p);
  m.scale.set(f.len * p, f.width, 1);
  uv.setX(1, p); uv.setX(3, p);
  uv.needsUpdate = true;
}

class Pool {
  constructor(parent, size, make) {
    this.items = [];
    for (let i = 0; i < size; i++) {
      const m = make();
      m.visible = false;
      m.userData.fx = { t: 0, dur: 1, active: false };
      parent.add(m);
      this.items.push(m);
    }
    this.next = 0;
  }
  get() {
    let m = this.items.find((x) => !x.userData.fx.active);
    if (!m) { m = this.items[this.next]; this.next = (this.next + 1) % this.items.length; }
    m.userData.fx.active = true; m.userData.fx.t = 0; m.visible = true;
    return m;
  }
}

const addMat = (opts) => new THREE.MeshBasicMaterial({ transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, ...opts });

export class MeshFX {
  constructor(root) {
    this.root = root;
    const ringTex = ringTexture();
    this.rings = new Pool(root, 8, () => new THREE.Mesh(new THREE.PlaneGeometry(1, 1), addMat({ map: ringTex, side: THREE.DoubleSide })));
    this.spheres = new Pool(root, 5, () => new THREE.Mesh(new THREE.SphereGeometry(0.5, 24, 16), addMat({ color: 0xffffff })));
    this.domes = new Pool(root, 3, () => {
      const m = new THREE.Mesh(new THREE.SphereGeometry(0.5, 28, 14, 0, Math.PI * 2, 0, Math.PI / 2), addMat({ color: 0x66ff88, side: THREE.DoubleSide }));
      return m;
    });
    const glowTex = radialTexture();
    this.glows = new Pool(root, 8, () => new THREE.Sprite(new THREE.SpriteMaterial({ map: glowTex, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending })));
    const scorch = decalTexture('scorch'), crack = decalTexture('crack');
    this.decalTex = { scorch, crack };
    this.decals = new Pool(root, 8, () => {
      const m = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), new THREE.MeshBasicMaterial({ map: scorch, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2 }));
      m.rotation.x = -Math.PI / 2;
      m.renderOrder = 2;
      return m;
    });
    // glowing cracks: additive twin of the crack decal, tinted and faded on its own
    const crackGlow = decalTexture('crackGlow');
    this.glowDecals = new Pool(root, 3, () => {
      const m = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), addMat({ map: crackGlow, polygonOffset: true, polygonOffsetFactor: -3 }));
      m.rotation.x = -Math.PI / 2;
      m.renderOrder = 3;
      return m;
    });
    // crack lines racing across the floor: a dark crack and its glowing twin, revealed from one end
    const stripGeo = () => { const g = new THREE.PlaneGeometry(1, 1); g.translate(0.5, 0, 0); return g; };
    const stripDark = stripTexture(false), stripGlow = stripTexture(true);
    this.strips = new Pool(root, 2, () => {
      const m = new THREE.Mesh(stripGeo(), new THREE.MeshBasicMaterial({ map: stripDark, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2 }));
      m.rotation.x = -Math.PI / 2;
      m.renderOrder = 2;
      return m;
    });
    this.glowStrips = new Pool(root, 2, () => {
      const m = new THREE.Mesh(stripGeo(), addMat({ map: stripGlow, polygonOffset: true, polygonOffsetFactor: -3 }));
      m.rotation.x = -Math.PI / 2;
      m.renderOrder = 3;
      return m;
    });
    this.all = [this.rings, this.spheres, this.domes, this.glows, this.decals, this.glowDecals, this.strips, this.glowStrips];
  }

  /** Expanding ring. axis: 'ground' (flat) or 'face' (faces camera along z) */
  ring(pos, { color = 0xffffff, from = 0.2, to = 2.4, dur = 0.45, axis = 'face', opacity = 1 } = {}) {
    const m = this.rings.get();
    m.position.copy(pos);
    m.rotation.set(axis === 'ground' ? -Math.PI / 2 : 0, axis === 'side' ? Math.PI / 2 : 0, 0);
    m.material.color.set(color);
    Object.assign(m.userData.fx, { dur, from, to, opacity, kind: 'ring' });
    return m;
  }
  sphere(pos, { color = 0xffffff, from = 0.2, to = 2, dur = 0.35, opacity = 1 } = {}) {
    const m = this.spheres.get();
    m.position.copy(pos);
    m.material.color.set(color);
    Object.assign(m.userData.fx, { dur, from, to, opacity, kind: 'sphere' });
    return m;
  }
  dome(pos, { color = 0x66ff88, from = 0.3, to = 3, dur = 0.6, opacity = 0.8 } = {}) {
    const m = this.domes.get();
    m.position.copy(pos);
    m.material.color.set(color);
    Object.assign(m.userData.fx, { dur, from, to, opacity, kind: 'sphere' });
    return m;
  }
  glow(pos, { color = 0xffffff, from = 0.5, to = 2, dur = 0.3, opacity = 1 } = {}) {
    const m = this.glows.get();
    m.position.copy(pos);
    m.material.color.set(color);
    Object.assign(m.userData.fx, { dur, from, to, opacity, kind: 'glow' });
    return m;
  }
  /** Ground mark. grow: seconds to spread out from the centre; rot: fixed turn (else random); y: floor height. */
  decal(x, z, { kind = 'scorch', size = 1.6, dur = 6, grow = 0, rot = null, y = 0 } = {}) {
    const m = this.decals.get();
    m.position.set(x, y + 0.012, z);
    m.material.map = this.decalTex[kind];
    m.rotation.z = rot ?? Math.random() * Math.PI * 2;
    m.scale.setScalar(grow ? size * 0.15 : size);
    Object.assign(m.userData.fx, { dur, kind: 'decal', opacity: 1, size, grow });
    return m;
  }
  /**
   * Glowing crack lines (same pattern as the 'crack' decal: pass the same rot and size to line them up).
   * Colour may be brighter than 1 so it blooms; the glow flares, then fades over dur.
   */
  crackGlow(x, z, { color = [0.35, 0.7, 1.4], size = 2.6, dur = 1.5, grow = 0, rot = 0, y = 0 } = {}) {
    const m = this.glowDecals.get();
    m.position.set(x, y + 0.016, z);
    m.material.color.setRGB(color[0], color[1], color[2]);
    m.rotation.z = rot;
    m.scale.setScalar(grow ? size * 0.15 : size);
    Object.assign(m.userData.fx, { dur, kind: 'glowDecal', opacity: 1, size, grow });
    return m;
  }

  /**
   * A crack that races across the floor from (ax, az) to (bx, bz) over `grow` seconds (at a steady speed),
   * with a glowing twin (colour may be brighter than 1 so it blooms) that fades over glowDur.
   */
  crackLine(ax, az, bx, bz, { y = 0, width = 0.6, dur = 6, grow = 0.3, glowDur = 1.5, color = [1.6, 0.55, 0.12] } = {}) {
    const len = Math.hypot(bx - ax, bz - az), rot = Math.atan2(-(bz - az), bx - ax);
    const place = (m, dy, kind, d) => {
      m.position.set(ax, y + dy, az);
      m.rotation.z = rot;
      Object.assign(m.userData.fx, { dur: d, kind, opacity: 1, len, width, grow });
      setReveal(m, grow ? 0 : 1);
      return m;
    };
    const dark = place(this.strips.get(), 0.013, 'strip', dur);
    const glow = place(this.glowStrips.get(), 0.017, 'glowStrip', glowDur);
    glow.material.color.setRGB(color[0], color[1], color[2]);
    return { dark, glow };
  }

  update(dt) {
    for (const pool of this.all) {
      for (const m of pool.items) {
        const f = m.userData.fx;
        if (!f.active) continue;
        f.t += dt;
        const k = Math.min(1, f.t / f.dur);
        if (f.kind === 'strip' || f.kind === 'glowStrip') {
          if (f.grow) setReveal(m, Math.min(1, f.t / f.grow));
          if (f.kind === 'strip') m.material.opacity = k < 0.7 ? 1 : 1 - (k - 0.7) / 0.3;
          else m.material.opacity = (k < 0.25 ? 1 : 1 - (k - 0.25) / 0.75) * (0.8 + Math.random() * 0.2);
        } else if (f.kind === 'decal' || f.kind === 'glowDecal') {
          if (f.grow) m.scale.setScalar(f.size * (0.15 + 0.85 * (1 - Math.pow(1 - Math.min(1, f.t / f.grow), 3))));
          if (f.kind === 'decal') m.material.opacity = k < 0.7 ? 1 : 1 - (k - 0.7) / 0.3;
          // glow: bright while spreading, flickers like live electricity, then fades out
          else m.material.opacity = (k < 0.25 ? 1 : 1 - (k - 0.25) / 0.75) * (0.8 + Math.random() * 0.2);
        } else {
          const e = 1 - Math.pow(1 - k, 3);
          const s = f.from + (f.to - f.from) * e;
          m.scale.setScalar(s);
          m.material.opacity = f.opacity * (1 - k) * (f.kind === 'glow' ? 1 : (1 - k * 0.3));
        }
        if (k >= 1) { f.active = false; m.visible = false; }
      }
    }
  }

  clear() {
    for (const pool of this.all) for (const m of pool.items) { m.userData.fx.active = false; m.visible = false; }
  }
}
