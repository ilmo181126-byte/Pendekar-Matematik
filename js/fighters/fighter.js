// A fighter in the world: model + animator + secondary motion + movement, hit reactions and knockdowns.
import * as THREE from 'three';
import { CONFIG } from '../config.js';
import { buildFighterModel } from './builder.js';
import { Animator } from './animator.js';
import { MOVES } from './moves.js';
import { JOINTS } from './poses.js';
import { radialTexture } from '../render/textures.js';
import { setOutlinesVisible } from '../render/toon.js';

const EASE = {
  out: (t) => 1 - Math.pow(1 - t, 3),
  in: (t) => t * t,
  inout: (t) => (t < 0.5 ? 2 * t * t : 1 - Math.pow(-2 * t + 2, 2) / 2),
  linear: (t) => t,
};

let blobGeo = null;

export class Fighter {
  /**
   * @param def roster entry
   * @param ctx { clock, fx } shared game services
   * @param glb optional loaded GLB scene (replaces the built-in model)
   */
  constructor(def, ctx, glb = null) {
    this.def = def;
    this.ctx = ctx;
    if (glb) this._fromGLB(glb);
    else {
      const m = buildFighterModel(def);
      this.root = m.root; this.J = m.joints; this.face = m.face; this.chains = m.chains; this.flash = m.flash;
    }
    this.anim = new Animator(this.J);
    this.anim.bouncy = true;
    this.dir = 1; this.homeX = 0;
    this.tween = null;
    this.airY = 0;
    this.state = 'idle';
    // blob shadow (always present; stronger when real shadows are off)
    blobGeo = blobGeo || new THREE.PlaneGeometry(1, 1);
    this.blob = new THREE.Mesh(blobGeo, new THREE.MeshBasicMaterial({ map: radialTexture('rgba(0,0,0,0.55)', 'rgba(0,0,0,0)', 'blob'), transparent: true, depthWrite: false }));
    this.blob.rotation.x = -Math.PI / 2; this.blob.position.y = 0.011; this.blob.renderOrder = 1;
    this.blob.scale.set(0.95, 0.75, 1);
    this.stepTimer = 0;
    this._tmp = new THREE.Vector3();
  }

  _fromGLB(scene) {
    this.root = new THREE.Group();
    this.root.add(scene);
    const J = { root: this.root };
    const find = (n) => scene.getObjectByName(n);
    J.body = find('body') || scene;
    J.hips = find('hips') || new THREE.Group();
    for (const j of JOINTS) J[j] = find(j) || new THREE.Group();
    for (const n of ['handTipL', 'handTipR', 'footTipL', 'footTipR', 'headCenter']) J[n] = find(n) || J.hips;
    scene.traverse((o) => { if (o.isMesh) { o.castShadow = true; } });
    this.J = J; this.face = null; this.chains = []; this.flash = { value: 0 };
  }

  addTo(scene) { scene.add(this.root); scene.add(this.blob); }
  removeFrom() { this.root.removeFromParent(); this.blob.removeFromParent(); }

  /** Place at x facing +x (dir 1) or -x (dir -1). */
  place(x, dir) {
    this.dir = dir; this.homeX = x;
    this.root.position.set(x, 0, 0);
    this.root.rotation.set(0, dir * (Math.PI / 2 - CONFIG.fighterTurn), 0);
    this.J.body.rotation.set(0, 0, 0); this.J.body.position.set(0, 0, 0);
    this.anim.setBase('guard'); this.anim.stop();
    this.anim.extraY = 0; this.airY = 0;
    this.tween = null; this.state = 'idle'; this.turnTo = null; this.bodyRot = null; this.jump = null;
    this.setFace('focus');
    this.root.updateMatrixWorld(true);
    this.chains.forEach((c) => c.reset());
  }

  setFace(e) { this.face && this.face.set(e); }
  setOutline(v) { setOutlinesVisible(this.root, v); }
  setShadowMode(realShadows) { this.blob.material.opacity = realShadows ? 0.45 : 1; }

  get x() { return this.root.position.x; }

  /** World position of a body point: handR/handL/footR/footL/head/chest/elbowR/kneeR... */
  point(name, out = new THREE.Vector3()) {
    const J = this.J;
    const map = {
      handR: J.handTipR, handL: J.handTipL, footR: J.footTipR, footL: J.footTipL,
      elbowR: J.elR, elbowL: J.elL, kneeR: J.knR, kneeL: J.knL,
      head: J.headCenter, chest: J.neck, hips: J.hips,
    };
    const o = map[name] || J.hips;
    o.updateWorldMatrix(true, false);
    return out.setFromMatrixPosition(o.matrixWorld);
  }
  chestPoint(out = new THREE.Vector3()) { return this.point('hips', out).add(this._tmp.set(0, 0.28, 0)); }

  hitFlash(amount = 1) { this.flash.value = Math.max(this.flash.value, amount); }

  /** Move root x over dur seconds with optional arc. Resolves on arrival. */
  moveTo(x, dur, { ease = 'out', arc = 0, dust = true } = {}) {
    return new Promise((resolve) => {
      this.tween = { from: this.root.position.x, to: x, t: 0, dur: Math.max(0.001, dur), ease: EASE[ease], arc, dust, resolve };
    });
  }

  /** Play a named clip (or clip object). Resolves at its end. onHit fires on the impact key. */
  play(clip, cb = {}, opts = {}) {
    const c = typeof clip === 'string' ? MOVES[clip] : clip;
    return this.anim.play(c, {
      onKey: (k) => {
        if (k.face) this.setFace(k.face);
        if (k.trail) this._startTrail(k.trail);
        if (k.jump) this._jump(k.jump, k.d * 2.2);
        if (k.land) this._land();
        cb.onKey && cb.onKey(k);
      },
      onHit: (k) => { this._stopTrail(); cb.onHit && cb.onHit(k); },
    }, opts);
  }
  pose(name, d = 0.2) { return this.anim.poseTo(name, d); }

  _startTrail(limb) {
    this._stopTrail();
    const fx = this.ctx.fx;
    const mid = limb === 'handR' ? 'elbowR' : limb === 'handL' ? 'elbowL' : limb === 'footR' ? 'kneeR' : 'kneeL';
    const a = new THREE.Vector3(), b = new THREE.Vector3();
    this.trailHandle = fx.trail(() => this.point(limb, a), () => this.point(mid, b).lerp(this.point(limb, a), 0.25), this.def.color2, 0.18);
  }
  _stopTrail() {
    if (this.trailHandle) {
      const h = this.trailHandle; this.trailHandle = null;
      this.ctx.clock.wait(0.08).then(() => h.stop());
    }
  }
  trailOn(limb, color, life = 0.25) {
    const a = new THREE.Vector3();
    const mid = limb.startsWith('hand') ? 'elbow' + limb.slice(-1) : 'knee' + limb.slice(-1);
    const b = new THREE.Vector3();
    return this.ctx.fx.trail(() => this.point(limb, a), () => this.point(mid, b), color || this.def.color2, life);
  }

  _jump(height, dur) { this.jump = { t: 0, dur, h: height }; this.anim.squash(0.88, 1.15); }
  _land() { this.anim.squash(1.18, 0.84); this.ctx.fx.landing(this.root.position); }

  /** Hop/jump in place (used by specials and victory). */
  hop(height, dur) {
    return new Promise((resolve) => { this.jump = { t: 0, dur, h: height, resolve }; this.anim.squash(0.88, 1.15); });
  }

  async hurt() {
    this.hitFlash(1);
    this.state = 'hurt';
    await this.play('hurt');
    if (this.state === 'hurt') this.state = 'idle';
  }

  async stumble() {
    if (this.anim.busy || this.state !== 'idle') return;
    this.state = 'stumble';
    const back = this.root.position.x - this.dir * 0.12;
    this.moveTo(back, 0.2, { dust: true });
    await this.play('stumble');
    await this.moveTo(this.homeX, 0.3, { ease: 'inout', dust: false });
    if (this.state === 'stumble') this.state = 'idle';
  }

  /** Fly back (distance, arc height, flight seconds), bounce, lie down, (optionally) get up. */
  async knockdown({ getUp = true, ko = false, distance = 1.4, arc = 0.9, fly = 0.5 } = {}) {
    const { clock, fx } = this.ctx;
    this.state = 'down';
    this.hitFlash(1);
    this.setFace('hurt');
    this.anim.stop();
    this.anim.setBase('lie');
    const body = this.J.body;
    const startX = this.root.position.x;
    const endX = THREE.MathUtils.clamp(startX - this.dir * distance, -3.6, 3.6);
    // flight: rotate onto the back while arcing
    this.moveTo(endX, fly, { ease: 'out', arc, dust: false });
    await this._rotateBody(-Math.PI / 2, fly, 0.18);
    fx.landing(this.root.position);
    fx.dust(this.root.position, { count: 10, size: 0.7 });
    this.ctx.onImpactSmall && this.ctx.onImpactSmall(this);
    // bounce
    this.moveTo(endX - this.dir * 0.25, 0.28, { ease: 'out', arc: 0.28, dust: false });
    await clock.wait(0.28);
    fx.dust(this.root.position, { count: 6, size: 0.5 });
    this.setFace(ko ? 'dizzy' : 'hurt');
    if (!getUp) return;
    await clock.wait(1.0);
    // get up
    this.setFace('hurt');
    this.anim.setBase('guard');
    this._rotateBody(0, 0.35, 0);
    await this.play('getUp');
    await this.moveTo(this.homeX, 0.35, { ease: 'inout' });
    this.state = 'idle';
  }

  _rotateBody(target, dur, lift) {
    return new Promise((resolve) => { this.bodyRot = { from: this.J.body.rotation.x, to: target, t: 0, dur, lift, resolve }; });
  }

  async victory() {
    this.state = 'victory';
    this.turnTo = 0;
    this.anim.setBase('victory');
    this._rotateBody(0, 0.2, 0);
    await this.play('victory');
    this.setFace('happy');
  }

  /** Called every frame with scaled dt. */
  update(dt) {
    this.anim.update(dt);
    this.face && this.face.update(dt);
    if (this.flash.value > 0) this.flash.value = Math.max(0, this.flash.value - dt * 7);

    // horizontal tween
    const tw = this.tween;
    let arcY = 0;
    if (tw) {
      tw.t += dt;
      const k = Math.min(1, tw.t / tw.dur);
      this.root.position.x = tw.from + (tw.to - tw.from) * tw.ease(k);
      if (tw.arc) arcY = Math.sin(k * Math.PI) * tw.arc;
      if (tw.dust) {
        this.stepTimer -= dt;
        if (this.stepTimer <= 0 && Math.abs(tw.to - tw.from) > 0.2) { this.stepTimer = 0.07; this.ctx.fx.footDust(this.root.position); }
      }
      if (k >= 1) { this.tween = null; tw.resolve(); }
    }
    // jump
    let jumpY = 0;
    if (this.jump) {
      const j = this.jump;
      j.t += dt;
      const k = Math.min(1, j.t / j.dur);
      jumpY = Math.sin(k * Math.PI) * j.h;
      if (k >= 1) { this.jump = null; this._land(); j.resolve && j.resolve(); }
    }
    // body rotation (knockdown)
    if (this.bodyRot) {
      const b = this.bodyRot;
      b.t += dt;
      const k = Math.min(1, b.t / b.dur);
      const e = EASE.inout(k);
      this.J.body.rotation.x = b.from + (b.to - b.from) * e;
      this.J.body.position.y = Math.abs(Math.sin(this.J.body.rotation.x)) * 0.16 + Math.sin(k * Math.PI) * b.lift;
      if (k >= 1) { this.bodyRot = null; b.resolve(); }
    }
    if (this.turnTo !== undefined && this.turnTo !== null) {
      this.root.rotation.y += (this.turnTo - this.root.rotation.y) * Math.min(1, dt * 4);
    }
    this.root.position.y = arcY + jumpY + this.airY;
    this.anim.extraY = 0;

    // blob shadow follows, shrinks when airborne
    const h = this.root.position.y;
    this.blob.position.x = this.root.position.x - (this.state === 'down' ? this.dir * 0.55 : 0);
    this.blob.position.z = this.root.position.z;
    const s = Math.max(0.35, 1 - h * 0.35);
    this.blob.scale.set(0.95 * s * (this.state === 'down' ? 1.8 : 1), 0.75 * s, 1);

    this.root.updateMatrixWorld(true);
    for (const c of this.chains) c.update(dt);
  }
}
