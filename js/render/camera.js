// Camera rig: side view slightly above, gentle drift, punch-in + shake, special low angles,
// KO orbit and joystick rotation that snaps back.
import * as THREE from 'three';
import { CONFIG } from '../config.js';

const C = CONFIG.camera;
const tmp = new THREE.Vector3();

const SPECIAL_DIST = Math.hypot(2.6, 3.4); // special-move camera distance on wide screens

export class CameraRig {
  constructor() {
    this.camera = new THREE.PerspectiveCamera(C.fov, 1, 0.1, 400);
    this.focus = new THREE.Vector3(0, C.lookHeight, 0);
    this.spanX = 3;            // horizontal span that must stay in frame
    this.time = 0;
    this.shake = 0;
    this.punch = 0;            // 0..1 zoom-in amount
    this.punchTarget = new THREE.Vector3();
    this.mode = 'side';        // side | special | shot | orbit | showroom | title | victory
    this.modeBlend = 0;
    this.special = { side: 1, target: new THREE.Vector3(), height: 0.5 };
    this.shot = { target: new THREE.Vector3(), from: new THREE.Vector3(0, 0, 1), dist: 3, fitX: 1, fitY: 1, minY: 0.1, lerp: 3.5 };
    this.orbit = { angle: 0, center: new THREE.Vector3(), radius: 5, t: 0 };
    this.joy = { x: 0, y: 0 };  // -1..1 from the joystick
    this.joySmooth = { x: 0, y: 0 };
    this.pos = new THREE.Vector3(0, C.height, C.distance);
    this.look = new THREE.Vector3(0, C.lookHeight, 0);
    this.view = { W: 16, fullH: 9, visH: 9 };
  }

  addShake(a) { this.shake = Math.min(1.2, this.shake + a); }
  punchIn(point, amount = 0.35) { this.punchTarget.copy(point); this.punch = Math.max(this.punch, amount); }
  setMode(mode, opts = {}) {
    this.mode = mode;
    if (mode === 'special') { this.special.side = opts.side ?? 1; this.special.target.copy(opts.target || this.focus); this.special.height = opts.height ?? 0.45; }
    if (mode === 'shot') {
      const o = this.shot;
      o.target.copy(opts.target || this.focus);
      o.from.copy(opts.from || tmp.set(0, 0, 1)).normalize();
      o.dist = opts.dist ?? 3; o.fitX = opts.fitX ?? 1; o.fitY = opts.fitY ?? 1; o.minY = opts.minY ?? 0.1; o.lerp = opts.lerp ?? 3.5;
    }
    if (mode === 'victory') { this.orbit.center.copy(opts.center || this.focus); }
    if (mode === 'orbit') { this.orbit.center.copy(opts.center || this.focus); this.orbit.angle = opts.angle ?? 0; this.orbit.radius = opts.radius ?? 4.5; this.orbit.t = 0; }
  }

  /** Distance needed so `spanX` world units fit across the visible width. */
  _fitDistance() {
    // fullH: virtual image height the fov spans (view offset); visH: rows not covered by panels
    const tan = Math.tan(THREE.MathUtils.degToRad(this.camera.fov) / 2);
    const { W, fullH, visH } = this.view;
    const half = this.spanX / 2 + 1.0;
    const dW = half * fullH / (tan * W);
    const dH = 1.45 * fullH / (tan * visH);
    return Math.max(C.distance * 0.8, dW, dH);
  }

  update(dt, realDt) {
    this.time += realDt;
    const t = this.time;
    this.joySmooth.x += (this.joy.x - this.joySmooth.x) * Math.min(1, realDt * 8);
    this.joySmooth.y += (this.joy.y - this.joySmooth.y) * Math.min(1, realDt * 8);

    const wantPos = new THREE.Vector3();
    const wantLook = new THREE.Vector3();
    let lerpK = 4;

    if (this.mode === 'side' || this.mode === 'title') {
      const d = this._fitDistance();
      const drift = C.driftAmount;
      const yaw = Math.sin(t * C.driftSpeed) * 0.07 + this.joySmooth.x * C.joystickYawMax + (this.mode === 'title' ? Math.sin(t * 0.15) * 0.35 : 0);
      const pitch = this.joySmooth.y * C.joystickPitchMax;
      const h = C.height + Math.max(0, d - C.distance) * 0.2 + Math.sin(t * C.driftSpeed * 1.3) * drift * 0.5 + pitch * d * 0.6;
      wantPos.set(this.focus.x + Math.sin(yaw) * d, Math.max(0.6, h), this.focus.z + Math.cos(yaw) * d);
      wantLook.copy(this.focus);
      // punch-in towards the impact point
      if (this.punch > 0.001) {
        tmp.copy(this.punchTarget).sub(wantPos).multiplyScalar(this.punch * 0.45);
        wantPos.add(tmp);
        wantLook.lerp(this.punchTarget, this.punch * 0.5);
      }
      lerpK = this.mode === 'title' ? 2 : 5;
    } else if (this.mode === 'special') {
      const s = this.special;
      // dramatic low angle close to the fighters; on narrow (portrait) screens pull back along the
      // same direction so both fighters and the effect still fit across the screen
      const tan = Math.tan(THREE.MathUtils.degToRad(this.camera.fov) / 2);
      const f = Math.max(1, 1.7 * this.view.fullH / (tan * this.view.W * SPECIAL_DIST));
      wantLook.copy(s.target).add(tmp.set(0, 0.6 + (f - 1) * 0.12, 0));
      wantPos.set(s.target.x - s.side * 2.6 * f, s.height + (f - 1) * 0.3 + Math.sin(t * 0.8) * 0.05, s.target.z + 3.4 * f + this.joySmooth.x * 2);
      lerpK = 3.5;
    } else if (this.mode === 'shot') {
      // cinematic shot: look at `target` from direction `from`, as close as `dist` while a box of
      // fitX × fitY half-size around the target still fits in the visible area (any screen shape)
      const o = this.shot;
      const tan = Math.tan(THREE.MathUtils.degToRad(this.camera.fov) / 2);
      const { W, fullH, visH } = this.view;
      const d = Math.max(o.dist, o.fitX * fullH / (tan * W), o.fitY * fullH / (tan * visH));
      wantLook.copy(o.target);
      wantPos.copy(o.from).multiplyScalar(d).add(o.target);
      wantPos.y = Math.max(o.minY, wantPos.y);
      lerpK = o.lerp;
    } else if (this.mode === 'orbit') {
      // K.O.: a slow sweep round the fallen fighter that eases to a stop (never swinging behind the
      // fighters); on narrow (portrait) screens it pulls back so both fighters and the throw still fit
      const o = this.orbit;
      const tan = Math.tan(THREE.MathUtils.degToRad(this.camera.fov) / 2);
      const { W, fullH, visH } = this.view;
      const r = Math.max(o.radius, 2.6 * fullH / (tan * W), 1.6 * fullH / (tan * visH));
      const sweep = Math.min(0.9, Math.asin(Math.min(1, 5 / r)));
      o.t += realDt;
      const a = o.angle + Math.sign(o.angle || 1) * sweep * (1 - Math.exp(-0.6 * o.t));
      wantLook.copy(o.center).add(tmp.set(0, 0.7, 0));
      wantPos.set(o.center.x + Math.sin(a) * r, o.center.y + 2.0 + (r - o.radius) * 0.08, o.center.z + Math.cos(a) * r);
      lerpK = 2.5;
    } else if (this.mode === 'victory') {
      const c = this.orbit.center;
      wantLook.set(c.x, 0.9, c.z);
      wantPos.set(c.x + Math.sin(t * 0.3) * 0.8, 1.5, c.z + 5.2);
      lerpK = 2.5;
    } else if (this.mode === 'showroom') {
      // fit the turntable + special preview (about 6 units wide, 4 tall) above the select card
      const tan = Math.tan(THREE.MathUtils.degToRad(this.camera.fov) / 2);
      const { W, fullH, visH } = this.view;
      const d = Math.max(5.2, 1.9 * fullH / (tan * W), 1.7 * fullH / (tan * visH));
      wantPos.set(0.2, 1.35 + (d - 5.2) * 0.1, d);
      wantLook.set(0.2, 1.05, 0);
      lerpK = 6;
    }

    const k = 1 - Math.exp(-lerpK * realDt);
    this.pos.lerp(wantPos, k);
    this.look.lerp(wantLook, k);
    this.punch = Math.max(0, this.punch - realDt * 1.6);

    const cam = this.camera;
    cam.position.copy(this.pos);
    if (this.shake > 0.001) {
      const s = this.shake * 0.12;
      cam.position.x += (Math.random() - 0.5) * s;
      cam.position.y += (Math.random() - 0.5) * s;
      this.shake = Math.max(0, this.shake - realDt * C.shakeDecay * this.shake - realDt * 0.5);
    }
    cam.lookAt(this.look);
  }

  snap() { this.update(0, 10); }
}
