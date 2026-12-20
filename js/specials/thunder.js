// THUNDER SLAM! Danial crouches as electricity crackles round his legs, launches off a cracking floor,
// flips in slow motion over the opponent with his right leg raised and charged, then drives his heel down
// as a lightning bolt strikes from the sky. A glowing star-shaped crack spreads across the floor and the
// opponent is thrown high and far. He lands on one knee and hops back to his place.
import * as THREE from 'three';
import { openCutIn, shot, sideView, during, V } from './common.js';
import { SHAPE } from '../vfx/effects.js';
import { getCrackLines } from '../vfx/meshfx.js';

const BLUE = 0x6ac8ff, PALE = 0xbfe8ff;
const JUMP_H = 2.1;        // apex height (clears the opponent's big chibi head during the flip)
const SLOW = 0.38;         // slow-motion time scale for the flip
const rnd = (a, b) => a + Math.random() * (b - a);
const smooth = (k) => k * k * (3 - 2 * k);
const _a = new THREE.Vector3(), _b = new THREE.Vector3(), _c = new THREE.Vector3();

/** Short electric arc somewhere around a point. */
function crackle(fx, p, spread, width = 0.03) {
  const a = V(p.x + rnd(-spread, spread), p.y + rnd(-spread, spread), p.z + rnd(-spread, spread));
  const b = a.clone().add(V(rnd(-1, 1), rnd(-1, 1), rnd(-1, 1)).multiplyScalar(spread * 1.6));
  fx.lightning.bolt(a, b, { width, life: 0.07, branches: 0, jag: 0.5 });
}

/** Chunks of floor thrown up (pos is on the floor). */
function debris(fx, pos, count, speed) {
  for (let i = 0; i < fx.n(count); i++) {
    const a = Math.random() * Math.PI * 2, r = rnd(0.3, 1) * speed;
    fx.alpha.emit({
      pos: V(pos.x + rnd(-0.2, 0.2), pos.y + 0.06, pos.z + rnd(-0.2, 0.2)),
      vel: V(Math.cos(a) * r * 0.6, rnd(0.6, 1) * speed * 1.4, Math.sin(a) * r * 0.4),
      life: rnd(0.6, 1.0), size: [rnd(0.07, 0.15), 0.06], color: 0x6b5a48, color2: 0x3d3329, alpha: [1, 0.9],
      gravity: 16, drag: 0.4, spin: rnd(-12, 12), shape: SHAPE.SQUARE,
    });
  }
}

/** World point on one of the crack lines of a crack decal at (x, gy, z) with turn rot and size. */
function crackPoint(cx, gy, cz, rot, size, line, k, out) {
  const p = line[k], c = Math.cos(rot), s = Math.sin(rot);
  const u = p[0] * c - p[1] * s, v = p[0] * s + p[1] * c;
  return out.set(cx + u * size, gy + 0.03, cz - v * size);
}

export default {
  id: 'thunder',
  // select-screen preview: start and slam spot that keep the whole move on the turntable and in frame
  previewAt: { x: -0.7, target: 0.25 },
  async play(ctx) {
    const { attacker: A, defender: D, fx, clock } = ctx;
    const body = A.J.body;
    const dir = A.dir;
    const hold = (name, d, ease = 'inout') => { A.anim.setBase(name); return A.anim.poseTo(name, d, ease); };
    const setFlip = (th) => {
      // spin the body round its middle (the body group pivots at the feet)
      const h = 0.62;
      body.rotation.x = th;
      body.position.set(0, h * (1 - Math.cos(th)), -h * Math.sin(th));
    };
    // electric aura on his body (bright blue rim), 0..1
    const aura = (k) => { const c = A.flash?.charge?.value; if (c) c.setRGB(0.22 * k, 0.55 * k, 1.25 * k); };
    const x0 = A.root.position.x;
    const gy = A.root.position.y - A.airY;   // floor height under him (the turntable top in the preview)
    const dx = D.root.position.x, dz = D.root.position.z;
    // the preview has no opponent: a lower jump, and the heel goes all the way down to the floor
    const jumpH = ctx.preview ? 1.8 : JUMP_H;
    const yHit = ctx.preview ? 0 : 1.43;     // height he stops at as the heel meets the opponent's head
    const crack0 = ctx.preview ? 0.9 : 1.4, crack1 = ctx.preview ? 1.95 : 3.6;   // crack sizes (stay on the turntable)
    const xApex = dx - dir * 0.38;           // heel lands on the opponent's head from here
    const LEAN = 0.35;                       // body leans back with the leg up, then forward into the slam
    let trails = [];
    // thin light streak behind a foot (tip to a little way up the shin)
    const streak = (limb, color, life) => {
      const a = new THREE.Vector3(), b = new THREE.Vector3(), c = new THREE.Vector3();
      const mid = limb === 'footR' ? 'kneeR' : 'kneeL';
      return fx.trail(() => A.point(limb, a), () => A.point(mid, b).lerp(A.point(limb, c), 0.7), color, life);
    };
    // the camera follows him through the jump and flip, from low in front, a little ahead of him
    const follow = () => {
      if (ctx.preview) return;
      ctx.cam.shot.target.set(A.root.position.x + dir * 0.35, A.airY * 0.8 + 0.6, 0);
    };
    // electricity runs along the raised right leg (hip → knee → foot) so it reads against a dark sky
    const legGlow = (power) => {
      const hip = A.point('hips', _c), knee = A.point('kneeR', _a), foot = A.point('footR', _b);
      for (let i = 0; i < fx.n(6); i++) {
        const t = Math.random();
        const p = t < 0.45 ? hip.clone().lerp(knee, t / 0.45) : knee.clone().lerp(foot, (t - 0.45) / 0.55);
        fx.add.emit({ pos: p, vel: V(rnd(-0.4, 0.4), rnd(-0.4, 0.4), rnd(-0.4, 0.4)), life: 0.07, size: [0.3 * power, 0.06], color: PALE, color2: BLUE, alpha: [0.9, 0], shape: SHAPE.DOT });
      }
      fx.add.emit({ pos: foot, life: 0.06, size: [0.55 * power, 0.35], color: PALE, alpha: [0.95, 0], shape: SHAPE.DOT });
      if (Math.random() < 0.45) fx.lightning.bolt(hip, knee, { width: 0.03, life: 0.05, branches: 0, jag: 0.5 });
      if (Math.random() < 0.6) fx.lightning.bolt(knee, foot, { width: 0.032, life: 0.05, branches: 0, jag: 0.5 });
    };
    let slowSet = false;
    try {
      // 1. banner, while the camera drops low and close in front of him
      shot(ctx, V(x0 + dir * 0.05, 0.78, 0.05), V(dir * 0.7, -0.05, 1), { dist: 2.2, fitX: 0.75, fitY: 0.98, minY: 0.3, lerp: 6 });
      await openCutIn(ctx);

      // 2. power up: deep crouch, electricity crackling round the legs
      A.setFace('attack');
      hold('slamCrouch', 0.22, 'out');
      A.anim.squash(1.1, 0.9);
      ctx.audio?.play('charge', { pan: ctx.side ? 0.4 : -0.4 });
      fx.mesh.ring(V(x0, gy + 0.05, 0), { color: BLUE, from: 1.6, to: 0.3, dur: 0.5, axis: 'ground', opacity: 0.8 });
      await during(ctx, 0.55, (dt, k) => {
        aura(0.45 * k);
        const legs = ['kneeL', 'kneeR', 'footL', 'footR'];
        if (Math.random() < 0.65) crackle(fx, A.point(legs[(Math.random() * 4) | 0], _a), 0.14, 0.028);
        if (Math.random() < 0.5) fx.glowDots(A.point(Math.random() < 0.5 ? 'footL' : 'footR', _b), { count: 1, color: PALE, color2: BLUE, size: 0.14, speed: 0.6, gravity: -2.5, spread: 0.15 });
        if (Math.random() < 0.2 * k) fx.sparks(V(x0 + rnd(-0.3, 0.3), gy + 0.05, rnd(-0.2, 0.2)), { count: 2, color: 0xffffff, color2: BLUE, speed: 3, size: 0.08 });
      });

      // 3. explosive jump: the floor cracks under his feet, light trails follow him up
      shot(ctx, V(x0 + dir * 0.35, 0.6, 0), V(-dir * 0.35, -0.12, 1), { dist: 3.5, fitX: 1.0, fitY: 1.35, minY: 0.3, lerp: 7 });
      A.tween = null;
      hold('slamLaunch', 0.07, 'out');
      A.anim.squash(0.8, 1.25);
      ctx.audio?.play('land', { pan: ctx.side ? 0.4 : -0.4 });
      ctx.audio?.play('whoosh', { pan: ctx.side ? 0.4 : -0.4, rate: 0.8 });
      const rot0 = Math.random() * Math.PI * 2;
      fx.mesh.decal(x0, 0, { kind: 'crack', size: crack0, dur: 6, grow: 0.12, rot: rot0, y: gy });
      fx.mesh.crackGlow(x0, 0, { size: crack0, dur: 0.7, grow: 0.12, rot: rot0, y: gy });
      fx.dust(V(x0, gy + 0.06, 0), { count: 14, size: 0.55, speed: 3, life: 0.8, ring: true });
      fx.mesh.ring(V(x0, gy + 0.05, 0), { color: 0xffffff, from: 0.3, to: 2.6, dur: 0.4, axis: 'ground', opacity: 0.7 });
      fx.sparks(V(x0, gy + 0.1, 0), { count: 14, color: 0xffffff, color2: BLUE, speed: 6 });
      debris(fx, V(x0, gy, 0), 8, 3);
      ctx.cam.addShake?.(0.35);
      trails = [streak('footR', PALE, 0.25), streak('footL', BLUE, 0.2)];

      // one airborne path from take-off to the apex over the opponent; the second half is the slow-motion flip
      const T1 = 0.3, T2 = 0.26, U1 = 0.54;
      const path = (u) => {
        A.root.position.x = x0 + (xApex - x0) * (1 - Math.pow(1 - u, 1.6));
        A.airY = jumpH * (1 - (1 - u) * (1 - u));
      };
      let tucked = false;
      await during(ctx, T1, (dt, k) => {
        path(k * U1);
        follow();
        if (!tucked && k > 0.45) { tucked = true; hold('tuck', 0.12); }
      });

      // 4. slow motion: front flip over the opponent, opening out into a raised, charged right leg
      clock.scale = SLOW; slowSet = true;
      ctx.audio?.play('whoosh', { pan: 0, rate: 0.55 });
      ctx.audio?.play('rumble', { pan: 0 });
      trails.forEach((t) => t.stop());
      trails = [];
      let opened = false;
      await during(ctx, T2, (dt, k) => {
        path(U1 + (1 - U1) * k);
        follow();
        setFlip((Math.PI * 2 - LEAN) * smooth(k));
        if (!opened && k > 0.55) {
          // the leg opens out and the sky darkens as the charge builds
          opened = true; hold('slamAxe', 0.12);
          ctx.dimScene && ctx.dimScene(true);
        }
        if (k < 0.55) { if (Math.random() < 0.6) fx.glowDots(A.point('footR', _a), { count: 1, color: PALE, color2: BLUE, size: 0.16, speed: 0.4, gravity: 0, spread: 0.05 }); }
        else { legGlow((k - 0.55) / 0.45); aura(0.45 + 0.55 * (k - 0.55) / 0.45); }
      });
      aura(1);
      setFlip(-LEAN);
      if (D.setFace) D.setFace('hurt');
      // hang at the top for a heartbeat: the raised leg glows with electricity, sparks reach for the sky
      fx.mesh.glow(A.point('hips', _a).add(V(0, 0.3, 0)), { color: BLUE, from: 2.2, to: 2.6, dur: 0.3, opacity: 0.4 });
      await during(ctx, 0.09, () => {
        legGlow(1);
        if (Math.random() < 0.35) {
          const foot = A.point('footR', _a);
          fx.lightning.bolt(foot, foot.clone().add(V(rnd(-0.3, 0.3), rnd(0.5, 0.9), rnd(-0.2, 0.2))), { width: 0.025, life: 0.06, branches: 0, jag: 0.5 });
        }
      });
      trails.forEach((t) => t.stop());

      // 5. the slam: real speed again, heel driven down onto the opponent; the camera rises to see the floor
      clock.scale = 1; slowSet = false;
      A.anim.setBase('slamDown');
      A.anim.poseTo('slamDown', 0.08, 'in');
      trails = [streak('footR', PALE, 0.2)];
      ctx.audio?.play('whoosh', { pan: ctx.side ? -0.3 : 0.3, rate: 1.4 });
      if (D.pose) D.pose('hurt', 0.08);
      await during(ctx, 0.09, (dt, k) => {
        A.airY = jumpH + (yHit - jumpH) * k * k;
        setFlip(-LEAN + (LEAN + 0.3) * k * k);
        follow();
        legGlow(1);
      });
      trails.forEach((t) => t.stop());

      // IMPACT: lightning from the sky, flash, freeze, a glowing star-shaped crack, the opponent thrown away;
      // the camera rises to look down on the floor
      shot(ctx, V(dx - D.dir * 0.4, 0.8, dz), V(-dir * 0.1, 0.36, 1), { dist: 4, fitX: 1.6, fitY: 1.25, minY: 0.3, lerp: 5 });
      const heel = A.point('footR', V());
      const floor = V(dx, gy + 0.02, dz);
      if (D.anim) D.anim.squash(1.3, 0.65);
      ctx.audio?.play('thunder', { pan: ctx.side ? -0.3 : 0.3 });
      ctx.audio?.play('impactBig', { pan: ctx.side ? -0.3 : 0.3 });
      const sky = V(heel.x + dir * 0.5, 7.5, heel.z - 0.3);
      fx.lightning.bolt(sky, heel, { width: 0.13, life: 0.5, branches: 5, jag: 0.3 });
      if (heel.y - floor.y > 0.3) fx.lightning.bolt(heel, floor, { width: 0.08, life: 0.4, branches: 2, jag: 0.4 });
      fx.lightning.bolt(V(dx - dir * 1.2, 7, dz - 0.5), V(dx + dir * 0.9, 0.02, dz + 0.4), { width: 0.07, life: 0.35, branches: 3 });
      // a quick white blink, then the frozen impact is visible; the strike lights the arena up again
      if (!ctx.preview && !ctx.ko) ctx.overlay.flash('#ffffff', 130, 0.7);   // a K.O. brings its own flash
      ctx.dimScene && ctx.dimScene(false);
      aura(0.45);
      fx.mesh.glow(heel, { color: PALE, from: 0.5, to: 1.5, dur: 0.22, opacity: 0.6 });
      fx.stars(heel, { count: 4, size: 0.75, color: 0xffffff, speed: 0.4, life: 0.25 });
      fx.sparks(heel, { count: 30, color: 0xffffff, color2: BLUE, speed: 11 });
      fx.sparks(V(dx, gy + 0.1, dz), { count: 20, color: 0xffffff, color2: BLUE, speed: 8, up: 1.4 });
      fx.mesh.ring(V(dx, gy + 0.06, dz), { color: BLUE, from: 0.4, to: 6.5, dur: 0.6, axis: 'ground', opacity: 0.7 });
      fx.mesh.ring(V(dx, gy + 0.07, dz), { color: 0xffffff, from: 0.3, to: 3.6, dur: 0.4, axis: 'ground', opacity: 0.45 });
      fx.mesh.ring(heel, { color: 0xffffff, from: 0.3, to: 2.6, dur: 0.25, axis: 'face', opacity: 0.5 });
      const rot = Math.random() * Math.PI * 2, size = crack1;
      fx.mesh.decal(dx, dz, { kind: 'crack', size, dur: 7, grow: 0.25, rot, y: gy });
      fx.mesh.crackGlow(dx, dz, { size, dur: 1.8, grow: 0.25, rot, y: gy });
      fx.dust(V(dx, gy + 0.08, dz), { count: 14, size: 0.6, speed: 4, life: 0.7, ring: true, color: 0x8a7e6a });
      fx.smoke(V(dx, gy + 0.2, dz), { count: 5, color: 0x4a4440, color2: 0x7a7268, size: 0.8, speed: 1.6, life: 1.0, spread: 0.5 });
      debris(fx, floor, 26, 4.5);
      ctx.cam.addShake?.(0.6);
      const imp = ctx.impact({ distance: 1.9, arc: 1.6, fly: 0.7 });
      clock.hitStop(12);

      // electricity crawls along the cracks for a second (arcs per second of game time, so a K.O. slow-motion
      // doesn't pile up extra arcs where the cracks meet)
      const lines = getCrackLines();
      let arcs = 0;
      during(ctx, 1.0, (dt, k, t) => {
        arcs += dt * 42 * (1 - k * 0.7);
        for (; arcs >= 1; arcs--) {
          const line = lines[(Math.random() * lines.length) | 0];
          const reach = Math.min(line.length - 2, Math.floor((t / 0.25) * (line.length - 1)));
          const s = (Math.random() * (reach + 1)) | 0;
          fx.lightning.bolt(crackPoint(dx, gy, dz, rot, size, line, s, _a), crackPoint(dx, gy, dz, rot, size, line, s + 1, _b), { width: 0.035, life: 0.08, branches: 0, jag: 0.5 });
          if (Math.random() < 0.3) fx.glowDots(_b, { count: 1, color: PALE, color2: BLUE, size: 0.12, speed: 0.5, gravity: -1.5 });
        }
      });

      clock.wait(0.35).then(() => { if (!ctx.preview && ctx.cam.mode === 'shot') sideView(ctx); });

      // 6. he drops onto the cracked floor in a one-knee landing
      const yFrom = A.airY;
      hold('slamLand', 0.14, 'out');
      await during(ctx, 0.16, (dt, k) => { A.airY = yFrom * (1 - k * k); setFlip(0.3 * (1 - k)); aura(0.45 - k * 0.1); });
      A.airY = 0;
      A._land();
      A.anim.squash(1.22, 0.8);
      ctx.audio?.play('land', { pan: ctx.side ? -0.2 : 0.2 });
      fx.sparks(V(A.root.position.x, gy + 0.1, 0), { count: 16, color: 0xffffff, color2: BLUE, speed: 5 });
      await during(ctx, 0.45, (dt, k) => {
        if (Math.random() < 0.4 * (1 - k)) crackle(fx, A.point(Math.random() < 0.5 ? 'kneeR' : 'handR', _a), 0.12, 0.025);
        aura(0.35 * (1 - k));
      });

      // 7. hop back to his place
      hold('slamHop', 0.15);
      await A.moveTo(A.homeX, 0.5, { ease: 'inout', arc: 0.9, dust: false });
      A._land();
      hold('guard', 0.2);
      await clock.wait(0.15);
      await imp;
    } finally {
      trails.forEach((t) => t.stop());
      if (slowSet && clock.scale === SLOW) clock.scale = 1;
      setFlip(0);
      A.airY = 0;
      A.anim.setBase('guard');
      aura(0);
    }
  },
};
