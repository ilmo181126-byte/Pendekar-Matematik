// Pose animator: blends joint rotations between keyframes with easing, adds procedural idle
// (breathing + light bounce) and squash & stretch. Time comes from the (pausable) game clock.
import { JOINTS, POSES, GUARD } from './poses.js';

const EASE = {
  linear: (t) => t,
  in: (t) => t * t * t,
  out: (t) => 1 - Math.pow(1 - t, 3),
  inout: (t) => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2),
  back: (t) => { const c = 1.7; return 1 + (c + 1) * Math.pow(t - 1, 3) + c * Math.pow(t - 1, 2); },
};

const copyPose = (p) => {
  const o = { ofs: [...(p.ofs || [0, 0, 0])], yaw: p.yaw || 0, tilt: p.tilt || 0 };
  for (const j of JOINTS) o[j] = [...(p[j] || [0, 0, 0])];
  return o;
};

export class Animator {
  constructor(joints) {
    this.J = joints;
    this.base = copyPose(GUARD);        // resting pose (guard / stand / lie)
    this.cur = copyPose(GUARD);
    this.from = null; this.to = null;
    this.clip = null; this.keyIdx = 0; this.t = 0;
    this.idleW = 1;
    this.time = Math.random() * 10;
    this.hipsBaseY = joints.hips.position.y;
    this.spin = 0; this.spinFrom = 0; this.spinTo = 0;
    // squash & stretch spring
    this.sq = { y: 1, v: 0, x: 1 };
    this.extraY = 0;   // jump height (set by fighter)
  }

  setBase(name) { this.base = copyPose(POSES[name] || GUARD); }

  /** Blend to a single pose over d seconds (no clip). */
  poseTo(name, d = 0.2, ease = 'inout') {
    return this.play({ keys: [{ pose: name, d, ease }] }, { hold: true });
  }

  /**
   * Play a clip. cb: { onKey(key), onHit() }. Resolves when the clip ends.
   * opts.hold: stay on the last key instead of blending back to the base pose.
   */
  play(clip, cb = {}, opts = {}) {
    if (this._resolve) this._resolve();
    return new Promise((resolve) => {
      this.clip = clip; this.cb = cb; this.opts = opts;
      this.keyIdx = -1; this._resolve = resolve;
      this._nextKey();
    });
  }

  stop() { this.clip = null; if (this._resolve) { const r = this._resolve; this._resolve = null; r(); } }
  get busy() { return !!this.clip; }

  _nextKey() {
    this.keyIdx++;
    const k = this.clip.keys[this.keyIdx];
    if (!k) {
      const r = this._resolve; this._resolve = null; this.clip = null;
      if (!this.opts.hold) { this.from = copyPose(this.cur); this.to = this.base; this.t = 0; this.blendDur = 0.18; }
      r && r();
      return;
    }
    this.from = copyPose(this.cur);
    this.to = typeof k.pose === 'string' ? copyPose(POSES[k.pose] || GUARD) : copyPose(k.pose);
    this.t = 0;
    this.blendDur = k.d;
    this.ease = EASE[k.ease || 'linear'];
    if (k.spin) { this.spinFrom = 0; this.spinTo = 0; }
    if (k.spinTo) { this.spinFrom = this.spin; this.spinTo = -Math.PI * 2; } else { this.spinFrom = this.spin = 0; this.spinTo = 0; }
    this.cb.onKey && this.cb.onKey(k);
    if (k.sq) this.squash(k.sq[0], k.sq[1]);
    if (k.hit && this.cb.onHit) this.cb.onHit(k);
    if (k.d <= 0) this._nextKey();
  }

  squash(sx, sy) { this.sq.y = sy; this.sq.x = sx; this.sq.v = 0; }

  update(dt) {
    this.time += dt;
    // advance blend
    if (this.from && this.to) {
      this.t += dt;
      const dur = Math.max(1e-4, this.blendDur);
      let k = Math.min(1, this.t / dur);
      const e = this.clip ? this.ease(k) : EASE.inout(k);
      const a = this.from, b = this.to, c = this.cur;
      for (const j of JOINTS) for (let i = 0; i < 3; i++) c[j][i] = a[j][i] + (b[j][i] - a[j][i]) * e;
      for (let i = 0; i < 3; i++) c.ofs[i] = a.ofs[i] + (b.ofs[i] - a.ofs[i]) * e;
      c.yaw = a.yaw + (b.yaw - a.yaw) * e; c.tilt = a.tilt + (b.tilt - a.tilt) * e;
      this.spin = this.spinFrom + (this.spinTo - this.spinFrom) * e;
      if (k >= 1) {
        if (this.clip) this._nextKey();
        else { this.from = null; }
      }
    } else if (!this.clip) {
      // ease toward base (e.g. base changed while idle)
      const c = this.cur, b = this.base, f = Math.min(1, dt * 8);
      for (const j of JOINTS) for (let i = 0; i < 3; i++) c[j][i] += (b[j][i] - c[j][i]) * f;
      for (let i = 0; i < 3; i++) c.ofs[i] += (b.ofs[i] - c.ofs[i]) * f;
      c.yaw += (b.yaw - c.yaw) * f; c.tilt += (b.tilt - c.tilt) * f;
    }
    // idle weight fades in when nothing plays
    const idleTarget = this.clip ? 0 : 1;
    this.idleW += (idleTarget - this.idleW) * Math.min(1, dt * 5);

    // squash spring
    const s = this.sq;
    s.v += (-(s.y - 1) * 320 - s.v * 14) * dt;
    s.y += s.v * dt;
    s.x += (1 - s.x) * Math.min(1, dt * 12);
    this._apply();
  }

  _apply() {
    const J = this.J, c = this.cur;
    const w = this.idleW, t = this.time;
    const breath = Math.sin(t * 2.4) * 0.03 * w;
    const bounce = Math.abs(Math.sin(t * 3.2)) * 0.022 * w * (this.bouncy ? 1 : 0.3);
    for (const j of JOINTS) {
      const r = c[j];
      J[j].rotation.set(r[0], r[1], r[2]);
    }
    J.spine.rotation.x += breath;
    J.head.rotation.x -= breath * 0.6;
    J.shL.rotation.z += breath * 0.5; J.shR.rotation.z -= breath * 0.5;
    J.hips.position.set(c.ofs[0], this.hipsBaseY + c.ofs[1] + bounce + this.extraY, c.ofs[2]);
    J.hips.rotation.set(0, c.yaw + this.spin, c.tilt);
    const sy = this.sq.y * (1 + breath * 0.15);
    const sx = 1 / Math.sqrt(Math.max(0.5, sy)) * (this.sq.x > 0 ? 1 : 1);
    J.body.scale.set(sx, sy, sx);
  }
}
