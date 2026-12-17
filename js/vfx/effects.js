// Effects facade: one object the game uses for every visual effect. All pooled.
import * as THREE from 'three';
import { CONFIG } from '../config.js';
import { ParticleSystem } from './particles.js';
import { MeshFX } from './meshfx.js';
import { Trails } from './trails.js';
import { Lightning } from './lightning.js';

const V = (x, y, z) => new THREE.Vector3(x, y, z);
const rnd = (a, b) => a + Math.random() * (b - a);
const _v = new THREE.Vector3();

export const SHAPE = { DOT: 0, STAR: 1, SMOKE: 2, LEAF: 3, SQUARE: 4, STREAK: 5 };

export class Effects {
  constructor() {
    this.root = new THREE.Group();
    this.root.name = 'effects';
    this.add = new ParticleSystem(CONFIG.particles.additiveMax, true);
    this.alpha = new ParticleSystem(CONFIG.particles.normalMax, false);
    this.root.add(this.alpha.mesh, this.add.mesh);
    this.mesh = new MeshFX(this.root);
    this.trails = new Trails(this.root);
    this.lightning = new Lightning(this.root);
    this.scale = 1;
  }
  setQuality(preset) { this.scale = preset.particles; }
  n(count) { return Math.max(1, Math.round(count * this.scale)); }
  attachTo(scene) { scene.add(this.root); }

  update(dt, camera) {
    this.add.update(dt); this.alpha.update(dt);
    this.mesh.update(dt); this.trails.update(dt); this.lightning.update(dt, camera);
  }
  clear() { this.add.clear(); this.alpha.clear(); this.mesh.clear(); this.trails.clear(); this.lightning.clear(); }

  // ---------- Building blocks ----------
  sparks(pos, { count = 18, color = 0xffe08a, color2 = 0xff7a2a, speed = 6, size = 0.12, life = 0.45, up = 1, dir = null } = {}) {
    for (let i = 0; i < this.n(count); i++) {
      _v.set(rnd(-1, 1), rnd(-0.3, 1) * up, rnd(-0.6, 0.6)).normalize().multiplyScalar(speed * rnd(0.4, 1));
      if (dir) _v.addScaledVector(dir, speed * 0.6);
      this.add.emit({ pos, vel: _v.clone(), life: life * rnd(0.6, 1.2), size: [size, size * 0.3], aspect: 4, align: true, color, color2, alpha: [1, 0], gravity: 6, drag: 2.5, shape: SHAPE.STREAK });
    }
  }
  stars(pos, { count = 6, color = 0xffffff, size = 0.35, speed = 2, life = 0.5 } = {}) {
    for (let i = 0; i < this.n(count); i++) {
      this.add.emit({ pos, vel: V(rnd(-1, 1), rnd(-0.5, 1), rnd(-0.5, 0.5)).multiplyScalar(speed), life: life * rnd(0.7, 1.2), size: [size, 0], color, alpha: [1, 0], spin: rnd(-4, 4), drag: 3, shape: SHAPE.STAR });
    }
  }
  glowDots(pos, { count = 10, color = 0xffffff, color2, size = 0.15, speed = 1.5, life = 0.8, gravity = -0.5, spread = 0.2 } = {}) {
    for (let i = 0; i < this.n(count); i++) {
      const p = V(pos.x + rnd(-spread, spread), pos.y + rnd(-spread, spread), pos.z + rnd(-spread, spread));
      this.add.emit({ pos: p, vel: V(rnd(-1, 1), rnd(-1, 1), rnd(-1, 1)).multiplyScalar(speed), life: life * rnd(0.6, 1.2), size: [size, 0], color, color2: color2 ?? color, alpha: [1, 0], gravity, drag: 1.5, shape: SHAPE.DOT });
    }
  }
  dust(pos, { count = 8, color = 0xcbbba0, size = 0.45, speed = 1.4, life = 0.7, ring = false } = {}) {
    for (let i = 0; i < this.n(count); i++) {
      let vel;
      if (ring) { const a = (i / count) * Math.PI * 2; vel = V(Math.cos(a) * speed, rnd(0.1, 0.5), Math.sin(a) * speed * 0.6); }
      else vel = V(rnd(-1, 1) * speed, rnd(0.2, 1) * speed * 0.6, rnd(-0.5, 0.5) * speed);
      this.alpha.emit({ pos: V(pos.x + rnd(-0.1, 0.1), Math.max(0.05, pos.y), pos.z + rnd(-0.1, 0.1)), vel, life: life * rnd(0.7, 1.3), size: [size * 0.5, size * 1.4], color, alpha: [0.55, 0], drag: 3, gravity: -0.3, spin: rnd(-1, 1), shape: SHAPE.SMOKE });
    }
  }
  smoke(pos, { count = 10, color = 0x2a2420, color2 = 0x6a625a, size = 0.8, speed = 1.2, life = 1.6, spread = 0.4 } = {}) {
    for (let i = 0; i < this.n(count); i++) {
      this.alpha.emit({ pos: V(pos.x + rnd(-spread, spread), pos.y + rnd(-spread, spread), pos.z + rnd(-spread, spread)), vel: V(rnd(-1, 1) * speed, rnd(0.3, 1.2) * speed, rnd(-0.5, 0.5) * speed), life: life * rnd(0.7, 1.2), size: [size * 0.6, size * 1.8], color, color2, alpha: [0.75, 0], drag: 1.6, gravity: -0.4, spin: rnd(-0.8, 0.8), shape: SHAPE.SMOKE });
    }
  }
  leaves(pos, { count = 10, color = 0x6fce4a, speed = 3, life = 1.4, spread = 0.5 } = {}) {
    for (let i = 0; i < this.n(count); i++) {
      this.alpha.emit({ pos: V(pos.x + rnd(-spread, spread), pos.y + rnd(0, spread * 2), pos.z + rnd(-spread, spread)), vel: V(rnd(-1, 1) * speed, rnd(0.2, 1.4) * speed, rnd(-1, 1) * speed), life: life * rnd(0.7, 1.2), size: [0.16, 0.12], color, color2: 0x3f8f2a, alpha: [1, 0], gravity: 1.2, drag: 1.5, spin: rnd(-8, 8), shape: SHAPE.LEAF });
    }
  }
  confetti(center, { count = 120, width = 5 } = {}) {
    const cols = [0xff4b6e, 0xffd23f, 0x3fd2ff, 0x7cff6b, 0xb36bff, 0xffffff];
    for (let i = 0; i < this.n(count); i++) {
      const c = cols[i % cols.length];
      this.alpha.emit({ pos: V(center.x + rnd(-width / 2, width / 2), center.y + rnd(2.5, 4.5), center.z + rnd(-1.5, 1.5)), vel: V(rnd(-1, 1), rnd(-0.5, 1.5), rnd(-0.6, 0.6)), life: rnd(2.5, 4), size: [0.13, 0.13], aspect: 0.6, color: c, alpha: [1, 0.9], gravity: 1.6, drag: 1.2, spin: rnd(-10, 10), shape: SHAPE.SQUARE });
    }
  }
  trail(getA, getB, color, life) { return this.trails.start(getA, getB, color, life); }

  // ---------- Composite effects ----------
  /** Standard hit: spark burst, star flash, shockwave ring, dust. */
  hit(pos, { color = 0xffd27a, dir = null, big = false } = {}) {
    this.sparks(pos, { count: big ? 34 : 18, color: 0xfff2c0, color2: color, speed: big ? 9 : 6, dir });
    this.stars(pos, { count: big ? 5 : 2, size: big ? 0.9 : 0.55, speed: 0.6, life: 0.25 });
    this.mesh.glow(pos, { color, from: 0.6, to: big ? 3.2 : 1.8, dur: 0.22 });
    this.mesh.ring(pos, { color: 0xffffff, from: 0.2, to: big ? 3.4 : 2.0, dur: 0.32, axis: 'face', opacity: 0.7 });
    this.dust(V(pos.x, 0.08, pos.z), { count: big ? 10 : 5, size: 0.5 });
  }
  footDust(pos, color = 0xd8ccb4) { this.dust(V(pos.x, 0.06, pos.z), { count: 3, size: 0.3, speed: 0.8, life: 0.5, color }); }
  landing(pos, color = 0xd8ccb4) {
    this.dust(V(pos.x, 0.06, pos.z), { count: 12, size: 0.42, speed: 2.4, life: 0.7, ring: true, color });
    this.mesh.ring(V(pos.x, 0.05, pos.z), { color: 0xffffff, from: 0.3, to: 2.2, dur: 0.4, axis: 'ground', opacity: 0.5 });
  }
  clashBurst(pos) {
    this.sparks(pos, { count: 26, color: 0xffffff, color2: 0x7ad7ff, speed: 8 });
    this.stars(pos, { count: 3, size: 0.8, speed: 0.4, life: 0.2 });
    this.mesh.glow(pos, { color: 0xbfe8ff, from: 0.5, to: 2.4, dur: 0.18 });
  }
}
