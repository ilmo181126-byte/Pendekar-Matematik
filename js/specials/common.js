// Helpers shared by special moves.
// A special receives ctx = { attacker, defender, side, fx, clock, cam, overlay, cutin, audio, preview, portrait,
//   addTicker(fn) → remove, impact() → Promise (applies damage/knockdown), dimScene(on) }.
import * as THREE from 'three';

export const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);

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
