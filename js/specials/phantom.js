// PHANTOM PURPLE STRIKE! Fading purple afterimages, a dash straight through the opponent with a bright
// white-purple light trail, and a white flash sphere on impact.
import * as THREE from 'three';
import { openCutIn, lowAngle, sideView, during, targetPoint, V } from './common.js';

const ghostCache = new WeakMap();
const ghostMat = new THREE.MeshBasicMaterial({ color: 0xc070ff, transparent: true, opacity: 0.5, blending: THREE.AdditiveBlending, depthWrite: false });

/** Pool of 6 translucent clones of the fighter used as afterimages. */
function getGhosts(fighter, root) {
  if (ghostCache.has(fighter)) { const gs = ghostCache.get(fighter); gs.forEach((g) => root.add(g.obj)); return gs; }
  const src = [];
  fighter.root.traverse((o) => src.push(o));
  const ghosts = [];
  for (let i = 0; i < 6; i++) {
    const obj = fighter.root.clone(true);
    const list = [];
    const mat = ghostMat.clone();
    obj.traverse((o) => {
      list.push(o);
      if (o.isMesh) {
        if (o.userData.isOutline) o.visible = false;
        else { o.material = mat; o.castShadow = false; }
      }
    });
    obj.visible = false;
    root.add(obj);
    ghosts.push({ obj, list, src, mat, life: 0 });
  }
  ghostCache.set(fighter, ghosts);
  return ghosts;
}
function snapGhost(g) {
  for (let i = 0; i < g.list.length && i < g.src.length; i++) {
    const s = g.src[i], d = g.list[i];
    d.position.copy(s.position); d.quaternion.copy(s.quaternion); d.scale.copy(s.scale);
  }
  g.obj.visible = true; g.life = 0.45;
}

export default {
  id: 'phantom',
  async play(ctx) {
    const { attacker: A, fx, clock } = ctx;
    const ghosts = getGhosts(A, fx.root);
    await openCutIn(ctx);
    const target = targetPoint(ctx);
    lowAngle(ctx, A.root.position.clone(), 0.5);

    // ghost updater
    const removeGhosts = ctx.addTicker((dt) => {
      for (const g of ghosts) {
        if (g.life <= 0) continue;
        g.life -= dt;
        const o = Math.max(0, g.life / 0.45);
        g.mat.opacity = o * 0.55;
        if (g.life <= 0) g.obj.visible = false;
      }
    });

    // gather: purple energy, crouch
    A.setFace('attack');
    A.pose('charge', 0.25);
    ctx.audio?.play('charge', { pan: ctx.side ? 0.4 : -0.4 });
    await during(ctx, 0.7, (dt, k) => {
      const c = A.chestPoint();
      if (Math.random() < 0.8) fx.glowDots(c, { count: 2, color: 0xc070ff, color2: 0xffffff, size: 0.2, speed: 2.5, spread: 0.6, gravity: -1.5 });
      if (Math.random() < 0.3) fx.mesh.ring(V(A.root.position.x, 0.05, 0), { color: 0xb060ff, from: 2, to: 0.3, dur: 0.35, axis: 'ground', opacity: 0.6 });
    });

    // flicker afterimages in place
    for (let i = 0; i < 2; i++) { snapGhost(ghosts[i]); ghosts[i].obj.position.x += (i ? 1 : -1) * 0.25; }
    sideView(ctx);
    A.pose('dashLean', 0.06);
    const trail = fx.trail(() => A.chestPoint(V()), () => A.point('hips', V()).add(V(0, -0.15, 0)), 0xe9b8ff, 0.4);
    const trail2 = A.trailOn('handR', 0xffffff, 0.3);
    ctx.audio?.play('whoosh', { pan: 0, rate: 1.4 });
    const startX = A.root.position.x;
    const endX = ctx.defender.root.position.x + A.dir * 1.3;
    let gi = 2, gt = 0, hitDone = false;
    let imp = null;
    await during(ctx, 0.24, (dt, k) => {
      const e = k * k * (3 - 2 * k);
      A.root.position.x = startX + (endX - startX) * e;
      gt -= dt;
      if (gt <= 0) { snapGhost(ghosts[gi % ghosts.length]); gi++; gt = 0.035; }
      fx.glowDots(A.chestPoint(V()), { count: 2, color: 0xd9a0ff, size: 0.16, speed: 0.6 });
      if (!hitDone && (endX - startX) * (A.root.position.x - target.x) > 0) {
        hitDone = true;
        fx.mesh.sphere(target, { color: 0xffffff, from: 0.3, to: 3.2, dur: 0.4 });
        fx.mesh.glow(target, { color: 0xd090ff, from: 1, to: 6, dur: 0.45 });
        fx.sparks(target, { count: 40, color: 0xffffff, color2: 0xb060ff, speed: 10 });
        fx.stars(target, { count: 5, size: 1, color: 0xf0d0ff });
        if (!ctx.preview) ctx.overlay.flash('#f3e0ff', 260, 0.75);
        ctx.audio?.play('impactBig', { pan: ctx.side ? -0.3 : 0.3 });
        imp = ctx.impact();
      }
    });
    trail.stop(); trail2.stop();
    if (!imp) imp = ctx.impact();
    A.anim.squash(1.2, 0.82);
    fx.dust(A.root.position, { count: 10, size: 0.6, speed: 2.5 });
    A.pose('pose', 0.15);
    await clock.wait(0.7);
    // dash home leaving one more afterimage
    snapGhost(ghosts[gi % ghosts.length]);
    A.pose('guard', 0.2);
    await A.moveTo(A.homeX, 0.35, { ease: 'inout' });
    await imp;
    await clock.wait(0.1);
    removeGhosts();
    ghosts.forEach((g) => { g.obj.visible = false; g.life = 0; });
  },
};
