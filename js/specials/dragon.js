// METEOR SMASH! Arjun's right fist bursts into flame. He drops to one knee and punches the floor: a glowing
// lava crack races across the floor to the opponent and a pillar of fire throws her into the air. In slow
// motion he leaps after her, rises above her and clasps both hands into one big flame, then hammers her
// down like a meteor. The floor cracks open with lava light, flames and rocks burst up; she bounces and
// lies in the glowing crack while he lands in a crouch and hops back to his place.
import * as THREE from 'three';
import { openCutIn, shot, sideView, during, debris, crackPoint, V } from './common.js';
import { SHAPE } from '../vfx/effects.js';
import { getCrackLines } from '../vfx/meshfx.js';

const ORANGE = 0xff7a1a, GOLD = 0xffc23d, HOT = 0xfff0b0, RED = 0xff3a0a;
const FIRE_A = 0xffd84a, FIRE_B = 0xd8300c;   // toon flames: yellow tongues that turn red as they rise
const LAVA = [1.7, 0.55, 0.1];   // glowing crack colour (brighter than 1, so it blooms)
const SLOW = 0.35;               // slow-motion time scale while she floats and he leaps after her
const FLOAT_H = 1.05;            // how high the pillar throws her (her belly is then ~0.36 higher)
const rnd = (a, b) => a + Math.random() * (b - a);
const smooth = (k) => k * k * (3 - 2 * k);
const _a = new THREE.Vector3(), _b = new THREE.Vector3(), _c = new THREE.Vector3();

/** Steady spawning: returns how many to spawn this frame for `perSec` per second of game time (whatever the
 *  frame rate or slow motion), scaled by the particle quality. */
const rate = (fx) => { let acc = 0; return (dt, perSec) => { acc += dt * perSec * fx.scale; const n = Math.floor(acc); acc -= n; return n; }; };

/**
 * One flame licking up from p: a solid toon flame (an upright pointed tongue or a round puff, yellow turning
 * red) and now and then a soft glowing core. Solid flames keep their colour where many overlap; only the
 * cores add light, so a big fire doesn't turn into a white blob.
 */
function flame(fx, p, { size = 0.35, life = 0.35, rise = 2.2, spread = 0.06, vel = null, glow = 0.3 } = {}) {
  const pos = V(p.x + rnd(-spread, spread), p.y + rnd(-spread, spread), p.z + rnd(-spread, spread));
  const v = vel ? V(vel.x + rnd(-0.3, 0.3), vel.y + rnd(-0.3, 0.3), vel.z + rnd(-0.3, 0.3)) : V(rnd(-0.35, 0.35), rise * rnd(0.6, 1.1), rnd(-0.35, 0.35));
  const l = life * rnd(0.7, 1.2), s = size * rnd(0.8, 1.2);
  const tongue = Math.random() < 0.6;
  fx.alpha.emit({
    pos, vel: v, life: l, size: tongue ? [s * 1.25, s * 0.3] : [s, s * 0.3], aspect: tongue ? 0.55 : 1, rot: tongue ? rnd(-0.25, 0.25) : undefined,
    color: FIRE_A, color2: FIRE_B, alpha: [1, 0], gravity: -1.5, drag: 1.8, shape: tongue ? SHAPE.LEAF : SHAPE.DOT,
  });
  if (Math.random() < glow) fx.add.emit({ pos, vel: v, life: l * 0.8, size: [s * 0.8, s * 0.2], color: 0xffa040, color2: 0xff3000, alpha: [0.4, 0], gravity: -1.5, drag: 1.8, shape: SHAPE.DOT });
}

/** Flames thrown out in a ring along the floor (and up). */
function flameRing(fx, p, count, speed, size = 0.4) {
  for (let i = 0; i < fx.n(count); i++) {
    const a = Math.random() * Math.PI * 2;
    flame(fx, p, { size, life: 0.4, vel: V(Math.cos(a) * speed, rnd(0.8, 2.2), Math.sin(a) * speed * 0.6) });
  }
}

export default {
  id: 'dragon',
  // select-screen preview: start and pillar spot that keep the whole move on the turntable and in frame
  previewAt: { x: -0.75, target: 0.45 },
  async play(ctx) {
    const { attacker: A, defender: D, fx, clock } = ctx;
    const body = A.J.body;
    const dir = A.dir;
    const pan = ctx.side ? 0.4 : -0.4;
    const real = !ctx.preview && !!D.J;    // a real opponent to throw (the preview only has a target spot)
    const hold = (name, d, ease = 'inout') => { A.anim.setBase(name); return A.anim.poseTo(name, d, ease); };
    const setFlip = (th) => {
      // turn the body round its middle (the body group pivots at the feet)
      const h = 0.62;
      body.rotation.x = th;
      body.position.set(0, h * (1 - Math.cos(th)), -h * Math.sin(th));
    };
    // fiery aura on his body (orange rim glow), 0..1
    const aura = (k) => { const c = A.flash?.charge?.value; if (c) c.setRGB(1.25 * k, 0.42 * k, 0.06 * k); };
    const hands = (out) => A.point('handL', out).lerp(A.point('handR', _b), 0.5);
    const x0 = A.root.position.x;
    const gy = A.root.position.y - A.airY;   // floor height under him (the turntable top in the preview)
    const dx = D.root.position.x, dz = D.root.position.z;
    const fwd = V(Math.sin(A.root.rotation.y), 0, Math.cos(A.root.rotation.y));   // toward her, on the floor

    // Her flight: she tips onto her back the way a knockdown does (the body turns round the feet), while her
    // feet slide toward him so that her middle stays over the pillar. Lying, her belly is at C.
    const DJ = real ? D.J : null;
    const dBack = V(-Math.sin(D.root.rotation.y), 0, -Math.cos(D.root.rotation.y));
    const setTip = (th) => {
      const s = Math.abs(Math.sin(th));
      DJ.body.rotation.x = th;
      DJ.body.position.y = s * 0.16;
      D.root.position.x = dx - dBack.x * 0.47 * s;
    };
    const C = real ? V(dx, gy + FLOAT_H + 0.36, dz + dBack.z * 0.47) : V(dx, gy + 0.9, dz);
    const crack0 = ctx.preview ? 0.8 : 1.1, crack1 = ctx.preview ? 1.5 : 3.4;   // crack sizes (stay on the turntable)
    const HAND_Y = 0.16, HAND_Z = 0.05;     // hands relative to his feet in the hammer pose, turned 1.1 forward
    const TH_HIT = 1.1;

    let trails = [], slowSet = false, launched = false, impacted = false;
    const stopTrails = () => { trails.forEach((t) => t.stop()); trails = []; };
    // thin flame streak behind a foot (tip to a little way up the shin)
    const streak = (limb, color, life) => {
      const a = new THREE.Vector3(), b = new THREE.Vector3(), c = new THREE.Vector3();
      const mid = limb === 'footR' ? 'kneeR' : 'kneeL';
      return fx.trail(() => A.point(limb, a), () => A.point(mid, b).lerp(A.point(limb, c), 0.7), color, life);
    };
    try {
      // 1. banner, while the camera drops low and close in front of him
      shot(ctx, V(x0 + dir * 0.05, 0.78, 0.05), V(dir * 0.7, -0.05, 1), { dist: 2.2, fitX: 0.75, fitY: 0.98, minY: 0.3, lerp: 6 });
      await openCutIn(ctx);

      // 2. fire fist: he raises his right fist and flames wrap round it
      A.setFace('attack');
      hold('meteorFist', 0.25, 'out');
      ctx.audio?.play('charge', { pan, rate: 0.8 });
      ctx.audio?.play('fire', { pan, rate: 0.8, delay: 0.15 });
      fx.mesh.ring(V(x0, gy + 0.05, 0), { color: ORANGE, from: 1.6, to: 0.3, dur: 0.5, axis: 'ground', opacity: 0.8 });
      const fistFire = rate(fx), embers = rate(fx);
      let wide = false;
      await during(ctx, 0.6, (dt, k) => {
        aura(0.55 * k);
        if (!wide && k > 0.55) {
          // the camera starts pulling back to show them both (framed a little toward her: thrown, she tips away)
          wide = true;
          shot(ctx, V((x0 + dx) / 2 + dir * 0.25, 0.95, 0), V(-dir * 0.1, 0.02, 1), { dist: 4.5, fitX: Math.abs(dx - x0) / 2 + 0.85, fitY: 1.25, minY: 0.3, lerp: 5 });
        }
        const fist = A.point('handR', _a);
        for (let i = fistFire(dt, 200); i > 0; i--) flame(fx, fist, { size: 0.25 + 0.22 * k, life: 0.32, rise: 1.7, spread: 0.08 });
        fx.add.emit({ pos: fist, life: 0.06, size: [0.35 + 0.15 * k, 0.25], color: 0xff9a30, alpha: [0.3, 0], shape: SHAPE.DOT });
        for (let i = embers(dt, 40); i > 0; i--) {
          fx.glowDots(fist, { count: 1, color: GOLD, color2: RED, size: 0.1, speed: 0.8, gravity: -2.5, spread: 0.12, life: 0.7 });
          fx.glowDots(V(x0 + rnd(-0.6, 0.6), gy + 0.08, rnd(-0.4, 0.4)), { count: 1, color: ORANGE, size: 0.1, gravity: -2.5, life: 0.9, spread: 0 });
        }
      });

      // 3. he drops to one knee and punches the floor
      hold('meteorPunch', 0.08, 'in');
      ctx.audio?.play('whoosh', { pan, rate: 1.2 });
      const punchFire = rate(fx);
      await during(ctx, 0.08, (dt) => { for (let i = punchFire(dt, 200); i > 0; i--) flame(fx, A.point('handR', _a), { size: 0.35, life: 0.2, rise: 0.5 }); });
      const fist = A.point('handR', V());
      fist.y = gy;
      A.anim.squash(1.15, 0.85);
      ctx.audio?.play('punch', { pan });
      ctx.audio?.play('impactBig', { pan, rate: 1.3 });
      clock.hitStop(5);
      ctx.cam.addShake?.(0.45);
      const rotP = Math.random() * Math.PI * 2;
      fx.mesh.decal(fist.x, fist.z, { kind: 'crack', size: crack0, dur: 6.5, grow: 0.1, rot: rotP, y: gy });
      fx.mesh.crackGlow(fist.x, fist.z, { color: LAVA, size: crack0, dur: 1.6, grow: 0.1, rot: rotP, y: gy });
      fx.mesh.ring(V(fist.x, gy + 0.05, fist.z), { color: ORANGE, from: 0.2, to: 2.2, dur: 0.35, axis: 'ground', opacity: 0.85 });
      fx.mesh.glow(V(fist.x, gy + 0.2, fist.z), { color: ORANGE, from: 0.5, to: 1.3, dur: 0.25, opacity: 0.4 });
      fx.sparks(V(fist.x, gy + 0.08, fist.z), { count: 18, color: HOT, color2: ORANGE, speed: 6, up: 1.2 });
      flameRing(fx, V(fist.x, gy + 0.05, fist.z), 12, 2.2, 0.35);
      debris(fx, fist, 8, 2.6);
      fx.dust(V(fist.x, gy + 0.06, fist.z), { count: 8, size: 0.45, speed: 2.4, life: 0.6, ring: true });

      // 4. a glowing lava crack races across the floor to her
      const end = V(dx - dir * 0.05, gy, dz);
      const RACE = 0.3;
      fx.mesh.crackLine(fist.x, fist.z, end.x, end.z, { y: gy, width: 0.6, dur: 6.5, grow: RACE, glowDur: 2.2, color: LAVA });
      ctx.audio?.play('rumble', { pan: 0 });
      if (real) { D.setFace('hurt'); D.pose('hurt', 0.15); }
      const tipFire = rate(fx), tipBits = rate(fx);
      await during(ctx, RACE, (dt, k) => {
        const tip = _a.lerpVectors(fist, end, k);
        for (let i = tipFire(dt, 200); i > 0; i--) flame(fx, tip, { size: 0.3, life: 0.3, rise: 2.4, spread: 0.08 });
        for (let i = tipBits(dt, 30); i > 0; i--) { fx.sparks(tip, { count: 2, color: HOT, color2: ORANGE, speed: 3, up: 1.5 }); debris(fx, tip, 1, 1.6); }
        aura(0.55 - 0.1 * k);
      });

      // 5. a pillar of fire bursts up under her and throws her into the air
      ctx.audio?.play('fire', { pan: -pan });
      ctx.audio?.play('impactBig', { pan: -pan, rate: 0.8 });
      ctx.cam.addShake?.(0.5);
      fx.mesh.glow(V(end.x, gy + 0.9, end.z), { color: ORANGE, from: 1.0, to: 2.4, dur: 0.5, opacity: 0.35 });
      fx.mesh.ring(V(end.x, gy + 0.05, end.z), { color: GOLD, from: 0.3, to: 3, dur: 0.45, axis: 'ground', opacity: 0.8 });
      fx.sparks(V(end.x, gy + 0.1, end.z), { count: 26, color: HOT, color2: ORANGE, speed: 9, up: 2.2 });
      debris(fx, end, 12, 3.4);
      if (real) {
        D.tween = null; D.jump = null; D.bodyRot = null;
        D.state = 'launched';
        launched = true;
        D.hitFlash(1);
        D.setFace('hurt');
        D.anim.stop();
        D.anim.setBase('airHurt');
        D.anim.poseTo('airHurt', 0.2, 'out');
        D.anim.squash(0.85, 1.2);
      }
      const pillarFire = rate(fx), pillarEmbers = rate(fx);
      const pillar = (dt, k) => {
        for (let i = pillarFire(dt, 320 * (1 - 0.6 * k)); i > 0; i--) {
          const a = Math.random() * Math.PI * 2, r = rnd(0.12, 0.34);
          flame(fx, V(end.x + Math.cos(a) * r, gy + rnd(0, 0.3), end.z + Math.sin(a) * r * 0.7), { size: rnd(0.42, 0.65), life: 0.42, vel: V(rnd(-0.4, 0.4), rnd(6, 8.5), rnd(-0.4, 0.4)), glow: 0.2 });
        }
        for (let i = pillarEmbers(dt, 30); i > 0; i--) fx.glowDots(V(end.x, gy + rnd(0.3, 1.6), end.z), { count: 1, color: GOLD, color2: RED, size: 0.12, speed: 1.2, gravity: -3, life: 0.8, spread: 0.25 });
      };
      // she flies up and tips back; he rises from the punch into a crouch, ready to leap after her
      const TH0 = -1.2;
      hold('slamCrouch', 0.2, 'out');
      await during(ctx, 0.3, (dt, k) => {
        pillar(dt, k * 0.5);
        if (real) {
          D.airY = FLOAT_H * 0.85 * (1 - (1 - k) * (1 - k));
          setTip(TH0 * smooth(k));
        }
      });

      // 6. slow motion: she floats, turning slowly onto her back; he leaps after her with flames trailing from
      // his feet and rises above her, clasping both hands into one big flame
      clock.scale = SLOW; slowSet = true;
      // a low camera looking up at them, closing in as he leaps toward her
      const riseCam = () => {
        if (ctx.preview || ctx.cam.mode !== 'shot') return;
        const o = ctx.cam.shot, ax = A.root.position.x;
        o.target.set((ax + C.x) / 2 + dir * 0.15, C.y + 0.4, 0);
        o.fitX = Math.abs(C.x - ax) / 2 + 0.95;
      };
      shot(ctx, V((x0 + C.x) / 2 + dir * 0.15, C.y + 0.4, 0), V(-dir * 0.25, -0.35, 1), { dist: 4, fitX: Math.abs(C.x - x0) / 2 + 0.95, fitY: 1.55, minY: 0.3, lerp: 4 });
      ctx.audio?.play('whoosh', { pan, rate: 0.6 });
      ctx.audio?.play('land', { pan });
      A.tween = null;
      hold('slamLaunch', 0.07, 'out');
      A.anim.squash(0.8, 1.25);
      fx.mesh.ring(V(x0, gy + 0.05, 0), { color: ORANGE, from: 0.3, to: 2.2, dur: 0.4, axis: 'ground', opacity: 0.7 });
      fx.dust(V(x0, gy + 0.06, 0), { count: 10, size: 0.5, speed: 2.6, life: 0.7, ring: true });
      flameRing(fx, V(x0, gy + 0.05, 0), 10, 1.8, 0.3);
      trails = [streak('footR', GOLD, 0.3), streak('footL', ORANGE, 0.25)];
      const W = V(C.x - dir * 0.45, C.y + 0.3, C.z);   // where he hangs before the hammer (his feet)
      const RISE = 0.3, HANG = 0.13;
      let tucked = false, wound = false, floatT = 0;
      const float = (dt) => {
        floatT += dt;
        if (!real) return;
        const f = Math.min(1, floatT / 0.3);
        D.airY = FLOAT_H * (0.85 + 0.15 * (1 - (1 - f) * (1 - f))) + Math.sin(floatT * 9) * 0.015 * f;
        setTip(TH0 + (-Math.PI / 2 - TH0) * smooth(f));
      };
      const lineFire = rate(fx), feetFire = rate(fx), handFire = rate(fx), handEmbers = rate(fx);
      const lineFlicker = (dt) => {
        for (let i = lineFire(dt, 24); i > 0; i--) flame(fx, _c.lerpVectors(fist, end, Math.random()).setY(gy + 0.03), { size: 0.2, life: 0.3, rise: 1.2, spread: 0.03 });
      };
      await during(ctx, RISE, (dt, k) => {
        float(dt);
        pillar(dt, 0.5 + 0.5 * k);
        lineFlicker(dt);
        riseCam();
        const e = 1 - (1 - k) * (1 - k);
        A.root.position.x = x0 + (W.x - x0) * (1 - Math.pow(1 - k, 1.6));
        A.root.position.z = W.z * e;
        A.airY = (W.y - gy) * (1 - Math.pow(1 - k, 2.2));
        for (let i = feetFire(dt, 130); i > 0; i--) flame(fx, A.point(i % 2 ? 'footL' : 'footR', _a), { size: 0.3, life: 0.3, rise: 0.4, spread: 0.05 });
        if (!tucked && k > 0.3) { tucked = true; hold('tuck', 0.1); }
        if (!wound && k > 0.6) { wound = true; hold('meteorWind', 0.12, 'out'); stopTrails(); }
        if (k > 0.6) setFlip(-0.45 * smooth((k - 0.6) / 0.4));
        aura(0.45 + 0.4 * k);
      });
      // both hands burst into one big flame; he hangs there for a heartbeat
      ctx.audio?.play('fire', { pan: 0, rate: 0.75 });
      ctx.audio?.play('charge', { pan: 0, rate: 1.2 });
      const hp = hands(V());
      fx.mesh.glow(hp, { color: ORANGE, from: 0.5, to: 1.6, dur: 0.3, opacity: 0.45 });
      fx.mesh.ring(hp, { color: ORANGE, from: 0.2, to: 1.8, dur: 0.3, axis: 'face', opacity: 0.6 });
      fx.sparks(hp, { count: 16, color: HOT, color2: ORANGE, speed: 5 });
      await during(ctx, HANG, (dt, k) => {
        float(dt);
        lineFlicker(dt);
        riseCam();
        aura(0.85 + 0.15 * k);
        const p = hands(_a);
        fx.add.emit({ pos: p, life: 0.07, size: [0.8 + 0.2 * k, 0.6], color: 0xff9a30, alpha: [0.3, 0], shape: SHAPE.DOT });
        for (let i = handFire(dt, 340); i > 0; i--) flame(fx, p, { size: 0.5 + 0.15 * k, life: 0.38, rise: 2.0, spread: 0.16 });
        for (let i = handEmbers(dt, 30); i > 0; i--) fx.glowDots(p, { count: 1, color: GOLD, color2: RED, size: 0.12, speed: 1.5, gravity: -2, life: 0.6, spread: 0.2 });
      });

      // 7. the hammer: real speed again, both fists swung down onto her belly
      clock.scale = 1; slowSet = false;
      hold('meteorHammer', 0.08, 'in');
      ctx.audio?.play('whoosh', { pan: 0, rate: 1.4 });
      trails = [A.trailOn('handR', GOLD, 0.22), A.trailOn('handL', ORANGE, 0.2)];
      const hit = V(C.x - fwd.x * HAND_Z, C.y - HAND_Y, C.z - fwd.z * HAND_Z);   // his feet when the fists land
      const from = V(A.root.position.x, gy + A.airY, A.root.position.z);
      await during(ctx, 0.09, (dt, k) => {
        float(dt);
        const e = k * k;
        A.root.position.x = from.x + (hit.x - from.x) * e;
        A.root.position.z = from.z + (hit.z - from.z) * e;
        A.airY = from.y + (hit.y - from.y) * e - gy;
        setFlip(-0.45 + (TH_HIT + 0.45) * e);
        for (let i = handFire(dt, 300); i > 0; i--) flame(fx, hands(_a), { size: 0.5, life: 0.25, rise: 1, spread: 0.1 });
      });
      // contact: a flash of fire on her belly, a short freeze; the camera rises to look down on the floor
      shot(ctx, V(C.x, 0.7, C.z), V(-dir * 0.1, 0.5, 1), { dist: 4, fitX: 1.7, fitY: 1.35, minY: 0.3, lerp: 5 });
      ctx.audio?.play('punch', { pan: -pan * 0.5 });
      ctx.audio?.play('impactBig', { pan: -pan * 0.5, rate: 1.2 });
      clock.hitStop(4);
      ctx.cam.addShake?.(0.5);
      const cp = hands(V());
      fx.mesh.glow(cp, { color: ORANGE, from: 0.6, to: 1.6, dur: 0.2, opacity: 0.45 });
      fx.mesh.ring(cp, { color: ORANGE, from: 0.3, to: 2.2, dur: 0.22, axis: 'face', opacity: 0.4 });
      fx.sparks(cp, { count: 22, color: HOT, color2: ORANGE, speed: 8 });
      flameRing(fx, cp, 10, 2.5, 0.45);
      if (real) {
        D.hitFlash(0.6);
        D.anim.setBase('airFold');
        D.anim.poseTo('airFold', 0.06, 'out');
        D.anim.squash(1.25, 0.8);
      }

      // 8. driven down like a meteor, a trail of fire behind her
      stopTrails();
      const tail = (dxo) => { const a = new THREE.Vector3(); return () => hands(a).add(_c.set(dxo, 0.05, 0)); };
      trails = [fx.trail(tail(-0.35), tail(0.35), ORANGE, 0.3), fx.trail(tail(-0.15), tail(0.15), GOLD, 0.2)];
      const DROP = 0.12;
      const hy0 = A.airY, ty = real ? C.y - FLOAT_H - gy : 0.04;   // how far his hands fall: to her belly on the floor, or the floor itself
      const dy = (C.y - gy) - ty;
      await during(ctx, DROP, (dt, k) => {
        const e = Math.pow(k, 1.6);
        if (real) D.airY = FLOAT_H * (1 - e);
        A.airY = hy0 - dy * e;
        setFlip(TH_HIT + 0.1 * k);
        const p = hands(_a);
        for (let i = handFire(dt, 360); i > 0; i--) flame(fx, p, { size: 0.55, life: 0.3, rise: 1.5, spread: 0.18 });
        for (let i = handEmbers(dt, 40); i > 0; i--) fx.smoke(p, { count: 1, color: 0x3a2a20, color2: 0x6a5a4a, size: 0.6, speed: 0.6, life: 0.9, spread: 0.15 });
      });
      stopTrails();

      // IMPACT: the floor cracks open with lava light, flames and rocks burst up, and she bounces into the crack
      if (real) {
        D.airY = 0;
        DJ.body.rotation.x = -Math.PI / 2;
        DJ.body.position.y = 0.16;
        D.root.position.x = dx - dBack.x * 0.47;
      }
      const cx = C.x, cz = C.z;
      const floor = V(cx, gy + 0.02, cz);
      if (!ctx.preview && !ctx.ko) ctx.overlay.flash('#ff9a40', 120, 0.3);   // a K.O. brings its own flash
      ctx.audio?.play('impactBig', { pan: -pan * 0.5 });
      ctx.audio?.play('fire', { pan: -pan * 0.5 });
      ctx.audio?.play('rumble', { pan: 0 });
      aura(0.5);
      const rot = Math.random() * Math.PI * 2, size = crack1;
      fx.mesh.decal(cx, cz, { kind: 'crack', size, dur: 7, grow: 0.22, rot, y: gy });
      fx.mesh.crackGlow(cx, cz, { color: LAVA, size, dur: 2.4, grow: 0.22, rot, y: gy });
      fx.mesh.glow(V(cx, gy + 0.4, cz), { color: ORANGE, from: 0.8, to: 2.4, dur: 0.35, opacity: 0.45 });
      fx.mesh.ring(V(cx, gy + 0.06, cz), { color: ORANGE, from: 0.4, to: 6, dur: 0.6, axis: 'ground', opacity: 0.75 });
      fx.mesh.ring(V(cx, gy + 0.07, cz), { color: GOLD, from: 0.3, to: 3.4, dur: 0.4, axis: 'ground', opacity: 0.35 });
      fx.sparks(V(cx, gy + 0.15, cz), { count: 30, color: HOT, color2: ORANGE, speed: 10, up: 1.4 });
      flameRing(fx, V(cx, gy + 0.05, cz), ctx.preview ? 14 : 24, ctx.preview ? 2.4 : 3.6, 0.5);
      fx.dust(V(cx, gy + 0.08, cz), { count: 14, size: 0.6, speed: 4, life: 0.7, ring: true, color: 0x8a7e6a });
      fx.smoke(V(cx, gy + 0.3, cz), { count: 6, color: 0x3a3230, color2: 0x6a6058, size: 0.85, speed: 1.6, life: 1.2, spread: 0.5 });
      debris(fx, floor, ctx.preview ? 14 : 26, 4.5);
      ctx.cam.addShake?.(0.7);
      impacted = true;
      const imp = ctx.impact({ distance: 0.2, arc: 0.45, fly: 0.32 });
      clock.hitStop(10);

      // flames lick up out of the cracks for a while (flames per second of game time, so a K.O. slow-motion
      // doesn't pile up extra flames where the cracks meet)
      const lines = getCrackLines();
      let flick = 0;
      during(ctx, 1.6, (dt, k, t) => {
        flick += dt * 55 * (1 - k * 0.8) * fx.scale;
        for (; flick >= 1; flick--) {
          const line = lines[(Math.random() * lines.length) | 0];
          const reach = Math.min(line.length - 1, Math.floor((t / 0.22) * (line.length - 1)));
          const s = (Math.random() * (reach + 1)) | 0;
          crackPoint(cx, gy, cz, rot, size * (ctx.preview ? 1 : 0.95), line, s, _c);
          flame(fx, _c, { size: rnd(0.18, 0.32), life: 0.35, rise: 1.4, spread: 0.04 });
          if (Math.random() < 0.15) fx.glowDots(_c, { count: 1, color: GOLD, color2: RED, size: 0.08, speed: 0.6, gravity: -2, life: 0.8, spread: 0 });
        }
      });

      clock.wait(0.4).then(() => { if (!ctx.preview && ctx.cam.mode === 'shot') sideView(ctx); });

      // 9. he springs off her and lands in a crouch in front of her
      const land = V(cx - dir * 0.95, 0, 0);
      const sp = V(A.root.position.x, A.airY, A.root.position.z);
      let crouched = false;
      await during(ctx, 0.34, (dt, k) => {
        const e = 1 - Math.pow(1 - k, 2);
        A.root.position.x = sp.x + (land.x - sp.x) * e;
        A.root.position.z = sp.z * (1 - e);
        A.airY = sp.y * (1 - k) + Math.sin(k * Math.PI) * 0.45;
        setFlip((TH_HIT + 0.1) * (1 - smooth(k)));
        if (!crouched && k > 0.45) { crouched = true; hold('slamLand', 0.16, 'out'); }
        aura(0.5 - 0.15 * k);
      });
      setFlip(0);
      A.airY = 0; A.root.position.z = 0;
      A._land();
      A.anim.squash(1.22, 0.8);
      ctx.audio?.play('land', { pan });
      fx.sparks(V(A.root.position.x, gy + 0.1, 0), { count: 12, color: HOT, color2: ORANGE, speed: 4 });
      const restFire = rate(fx);
      await during(ctx, 0.45, (dt, k) => {
        for (let i = restFire(dt, 30 * (1 - k)); i > 0; i--) flame(fx, A.point('handR', _a), { size: 0.22, life: 0.3, rise: 1.2, spread: 0.05 });
        aura(0.35 * (1 - k));
      });

      // 10. hop back to his place
      hold('slamHop', 0.15);
      await A.moveTo(A.homeX, 0.5, { ease: 'inout', arc: 0.7, dust: false });
      A._land();
      hold('guard', 0.2);
      await clock.wait(0.15);
      await imp;
    } finally {
      stopTrails();
      if (slowSet && clock.scale === SLOW) clock.scale = 1;
      setFlip(0);
      A.airY = 0;
      A.root.position.z = 0;
      A.anim.setBase('guard');
      aura(0);
      if (launched && !impacted) {
        // something went wrong before she landed: put her back on her feet
        D.airY = 0;
        DJ.body.rotation.x = 0; DJ.body.position.set(0, 0, 0);
        D.root.position.x = dx;
        D.state = 'idle';
        D.anim.setBase('guard');
      }
    }
  },
};
