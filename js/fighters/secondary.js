// Secondary motion: verlet chains for sash tails, hair locks and headband tails. Simulated in world space
// (so they lag and swing when the fighter dashes), drawn under the fighter root.
import * as THREE from 'three';
import { toonMaterial } from '../render/toon.js';

const _a = new THREE.Vector3(), _d = new THREE.Vector3(), _rest = new THREE.Vector3(), _q = new THREE.Quaternion(), _inv = new THREE.Matrix4();
const DOWN = new THREE.Vector3(0, -1, 0);
const GRAV = -9.8;

export class Chain {
  /**
   * @param anchor Object3D the chain hangs from
   * @param offset local offset on the anchor
   * @param opts { segments, length, width, thickness, color, rest: Vector3 (local-root rest direction bias), stiffness, flash }
   */
  constructor(root, anchor, offset, opts) {
    this.root = root; this.anchor = anchor; this.offset = offset.clone();
    this.n = opts.segments || 4;
    this.len = (opts.length || 0.4) / this.n;
    this.rest = (opts.rest || new THREE.Vector3(0, -1, -0.3)).clone().normalize();
    this.stiff = opts.stiffness ?? 6;
    this.pts = []; this.prev = [];
    this.meshes = [];
    const mat = toonMaterial(opts.color, { flash: opts.flash, side: THREE.DoubleSide });
    for (let i = 0; i < this.n; i++) {
      const taper = 1 - (i / this.n) * (opts.taper ?? 0.35);
      const geo = new THREE.BoxGeometry(opts.width * taper, this.len * 1.08, opts.thickness || 0.02);
      geo.translate(0, -this.len / 2, 0);
      const m = new THREE.Mesh(geo, mat);
      m.castShadow = true;
      root.add(m);
      this.meshes.push(m);
    }
    this.inited = false;
  }

  _anchorWorld(out) { return out.copy(this.offset).applyMatrix4(this.anchor.matrixWorld); }

  reset() {
    this.anchor.updateWorldMatrix(true, false);
    this._anchorWorld(_a);
    const restW = this.rest.clone().transformDirection(this.root.matrixWorld);
    this.pts = []; this.prev = [];
    for (let i = 0; i <= this.n; i++) {
      const p = _a.clone().addScaledVector(restW, this.len * i);
      this.pts.push(p); this.prev.push(p.clone());
    }
    this.inited = true;
  }

  update(dt) {
    if (!this.inited) this.reset();
    dt = Math.min(dt, 1 / 30);
    const steps = 2, h = dt / steps;
    this.root.updateWorldMatrix(true, false);
    const restW = _rest.copy(this.rest).transformDirection(this.root.matrixWorld);
    for (let s = 0; s < steps; s++) {
      this._anchorWorld(this.pts[0]);
      this.prev[0].copy(this.pts[0]);
      for (let i = 1; i <= this.n; i++) {
        const p = this.pts[i], q = this.prev[i];
        const vx = (p.x - q.x) * 0.94, vy = (p.y - q.y) * 0.94, vz = (p.z - q.z) * 0.94;
        q.copy(p);
        // gravity + springy pull towards the rest direction so it settles
        const target = _a.copy(this.pts[i - 1]).addScaledVector(restW, this.len);
        p.x += vx + (target.x - p.x) * this.stiff * h * h * 60;
        p.y += vy + GRAV * h * h * 0.5 + (target.y - p.y) * this.stiff * h * h * 60;
        p.z += vz + (target.z - p.z) * this.stiff * h * h * 60;
        if (p.y < 0.02) p.y = 0.02;
      }
      for (let it = 0; it < 2; it++) {
        for (let i = 1; i <= this.n; i++) {
          const a = this.pts[i - 1], b = this.pts[i];
          _d.subVectors(b, a);
          const l = _d.length() || 1e-5;
          b.copy(a).addScaledVector(_d, this.len / l);
        }
      }
    }
    // draw: convert to root-local
    _inv.copy(this.root.matrixWorld).invert();
    const rootQ = new THREE.Quaternion();
    this.root.getWorldQuaternion(rootQ).invert();
    for (let i = 0; i < this.n; i++) {
      const m = this.meshes[i];
      m.position.copy(this.pts[i]).applyMatrix4(_inv);
      _d.subVectors(this.pts[i + 1], this.pts[i]).normalize().applyQuaternion(rootQ);
      _q.setFromUnitVectors(DOWN, _d);
      m.quaternion.copy(_q);
    }
  }
}
