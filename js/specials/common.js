// Helpers shared by special moves.
// A special receives ctx = { attacker, defender, side, fx, clock, cam, overlay, cutin, audio, preview, portrait,
//   addTicker(fn) → remove, impact() → Promise (applies damage/knockdown), dimScene(on) }.
import * as THREE from 'three';
import { SHAPE } from '../vfx/effects.js';

export const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);
const rnd = (a, b) => a + Math.random() * (b - a);

export async function openCutIn(ctx) {
  if (ctx.preview) return;
  const a = ctx.attacker.def;
  ctx.audio?.play('special', { pan: ctx.side ? 0.4 : -0.4 });
  await ctx.cutin.play({ portrait: ctx.portrait, color: a.color, color2: a.color2, name: a.specialName, side: ctx.side });
}

export function lowAngle(ctx, target, height = 0.45) {
  if (ctx.preview) return;
  ctx.cam.setMode('special', { side: ctx.attacker.dir, target, height });
}

/**
 * Cinematic camera shot (skipped in the select-screen preview): look at `target` from direction `from`,
 * no closer than `dist`, keeping a fitX × fitY half-size box around the target on screen.
 */
export function shot(ctx, target, from, { dist = 3, fitX = 1, fitY = 1, minY = 0.1, lerp = 3.5 } = {}) {
  if (ctx.preview) return;
  ctx.cam.setMode('shot', { target, from, dist, fitX, fitY, minY, lerp });
}

export function sideView(ctx) { if (!ctx.preview) ctx.cam.setMode('side'); }

/** Run fn(dt, t) every frame for `dur` seconds of game time. */
export function during(ctx, dur, fn) {
  return new Promise((resolve) => {
    let t = 0;
    const remove = ctx.addTicker((dt) => {
      t += dt;
      fn(dt, Math.min(1, t / dur), t);
      if (t >= dur) { remove(); resolve(); }
    });
  });
}

/** Where the defender is (works for a real fighter or the preview dummy). */
export function targetPoint(ctx, out = V()) {
  const d = ctx.defender;
  return d.chestPoint ? d.chestPoint(out) : out.copy(d.root.position).add(V(0, 0.8, 0));
}

/** Chunks of floor thrown up (pos is on the floor). */
export function debris(fx, pos, count, speed) {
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
export function crackPoint(cx, gy, cz, rot, size, line, k, out) {
  const p = line[k], c = Math.cos(rot), s = Math.sin(rot);
  const u = p[0] * c - p[1] * s, v = p[0] * s + p[1] * c;
  return out.set(cx + u * size, gy + 0.03, cz - v * size);
}
