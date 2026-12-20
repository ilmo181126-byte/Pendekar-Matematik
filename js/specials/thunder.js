// THUNDER BLAST! Dark clouds gather and the screen dims, then branching, flickering lightning strikes the
// opponent, with electric arcs on their body and a white starburst.
import { openCutIn, lowAngle, sideView, during, targetPoint, V } from './common.js';

export default {
  id: 'thunder',
  async play(ctx) {
    const { attacker: A, fx, clock } = ctx;
    await openCutIn(ctx);
    const target = targetPoint(ctx);
    const D = ctx.defender;
    // low shot between the two fighters, looking up into the storm gathering over the opponent
    lowAngle(ctx, A.root.position.clone().lerp(D.root.position, 0.5).add(V(0, 0.8, 0)), 0.3);
    A.setFace('attack');
    A.pose('armUp', 0.3);
    ctx.dimScene && ctx.dimScene(true);
    ctx.audio?.play('rumble', { pan: 0 });

    // clouds gather over the opponent
    const cloudY = 3.1; // low enough to be on screen above the opponent
    await during(ctx, 1.0, (dt, k) => {
      const cx = D.root.position.x;
      for (let i = 0; i < fx.n(3); i++) {
        const a = Math.random() * Math.PI * 2, r = 2.5 - k * 1.5 + Math.random() * 0.8;
        fx.alpha.emit({ pos: V(cx + Math.cos(a) * r, cloudY + Math.random() * 0.6, Math.sin(a) * r * 0.6), vel: V(-Math.cos(a) * 1.5, 0, -Math.sin(a) * 1), life: 1.6, size: [1.2, 2.2], color: 0x23253a, color2: 0x3a3d58, alpha: [0.85, 0], drag: 1.5, spin: (Math.random() - 0.5), shape: 2 });
      }
      // charge sparks on the raised hand
      if (Math.random() < 0.7) fx.glowDots(A.point('handR', V()), { count: 1, color: 0x9fe8ff, size: 0.2, speed: 1.5 });
      if (Math.random() < 0.12) fx.lightning.bolt(V(cx + (Math.random() - 0.5) * 2, cloudY + 0.3, 0), V(cx + (Math.random() - 0.5) * 3, cloudY - 0.4, 0.3), { width: 0.03, life: 0.12, branches: 1 });
    });

    // strike!
    sideView(ctx);
    A.anim.squash(0.9, 1.12);
    ctx.audio?.play('thunder', { pan: ctx.side ? -0.3 : 0.3 });
    const top = V(target.x, cloudY + 0.5, target.z);
    fx.lightning.bolt(top, target.clone().add(V(0, -0.2, 0)), { width: 0.13, life: 0.6, branches: 5 });
    fx.lightning.bolt(top.clone().add(V(0.6, 0, 0)), V(target.x - 0.3, 0.05, 0.2), { width: 0.07, life: 0.45, branches: 3 });
    fx.lightning.bolt(V(A.point('handR', V()).x, A.point('handR', V()).y, 0), top, { width: 0.05, life: 0.3, branches: 1 });
    if (!ctx.preview) ctx.overlay.flash('#ffffff', 300, 0.9);
    fx.mesh.glow(target, { color: 0xbfe8ff, from: 2, to: 8, dur: 0.4 });
    fx.stars(target, { count: 6, size: 2.2, color: 0xffffff, speed: 0.3, life: 0.35 });
    fx.sparks(target, { count: 40, color: 0xffffff, color2: 0x6ac8ff, speed: 10 });
    fx.mesh.ring(V(target.x, 0.06, target.z), { color: 0x9fe8ff, from: 0.3, to: 4, dur: 0.5, axis: 'ground' });
    fx.mesh.decal(target.x, target.z, { kind: 'crack', size: 2.6, dur: 7 });
    const imp = ctx.impact();

    // electric arcs crawl over the opponent's body
    await during(ctx, 0.9, (dt, k) => {
      if (Math.random() < 0.55) {
        const c = targetPoint(ctx);
        const a = V(c.x + (Math.random() - 0.5) * 0.6, c.y + (Math.random() - 0.3) * 0.8, c.z + (Math.random() - 0.5) * 0.5);
        const b = a.clone().add(V((Math.random() - 0.5) * 0.7, (Math.random() - 0.5) * 0.7, (Math.random() - 0.5) * 0.4));
        fx.lightning.bolt(a, b, { width: 0.025, life: 0.1, branches: 1, jag: 0.6 });
      }
      if (k > 0.3) ctx.dimScene && ctx.dimScene(false);
    });
    A.pose('guard', 0.3);
    await clock.wait(0.2);
    await imp;
  },
};
