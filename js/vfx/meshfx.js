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
  } else {
    // cracks
    g.strokeStyle = 'rgba(15,10,25,0.85)'; g.lineCap = 'round';
    for (let i = 0; i < 9; i++) {
      let a = (i / 9) * Math.PI * 2 + Math.random() * 0.4, x = 0, y = 0, w = 7;
      g.beginPath(); g.moveTo(0, 0);
      for (let k = 0; k < 6; k++) {
        a += (Math.random() - 0.5) * 0.8;
        x += Math.cos(a) * S * 0.07; y += Math.sin(a) * S * 0.07;
        g.lineWidth = w; w *= 0.75; g.lineTo(x, y);
      }
      g.stroke();
    }
    const grd = g.createRadialGradient(0, 0, 0, 0, 0, S * 0.2);
    grd.addColorStop(0, 'rgba(0,0,0,0.5)'); grd.addColorStop(1, 'rgba(0,0,0,0)');
    g.fillStyle = grd; g.fillRect(-S / 2, -S / 2, S, S);
  }
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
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
    this.all = [this.rings, this.spheres, this.domes, this.glows, this.decals];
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
  decal(x, z, { kind = 'scorch', size = 1.6, dur = 6 } = {}) {
    const m = this.decals.get();
    m.position.set(x, 0.012, z);
    m.material.map = this.decalTex[kind];
    m.rotation.z = Math.random() * Math.PI * 2;
    m.scale.setScalar(size);
    Object.assign(m.userData.fx, { dur, kind: 'decal', opacity: 1 });
    return m;
  }

  update(dt) {
    for (const pool of this.all) {
      for (const m of pool.items) {
        const f = m.userData.fx;
        if (!f.active) continue;
        f.t += dt;
        const k = Math.min(1, f.t / f.dur);
        if (f.kind === 'decal') {
          m.material.opacity = k < 0.7 ? 1 : 1 - (k - 0.7) / 0.3;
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
