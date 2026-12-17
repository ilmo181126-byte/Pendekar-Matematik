// DRAGON FIRE BLAST! Charges a fireball between the hands (embers, heat glow), then fires a blast that winds
// like a dragon; fiery burst and dark smoke on impact, scorch mark on the mat.
import * as THREE from 'three';
import { radialTexture } from '../render/textures.js';
import { openCutIn, lowAngle, sideView, during, targetPoint, V } from './common.js';

let ball = null;
function getBall(root) {
  if (!ball) {
    const core = new THREE.Mesh(new THREE.SphereGeometry(0.2, 20, 14), new THREE.MeshBasicMaterial({ color: new THREE.Color(3, 1.6, 0.5), transparent: true, blending: THREE.AdditiveBlending, depthWrite: false }));
    const halo = new THREE.Sprite(new THREE.SpriteMaterial({ map: radialTexture(), color: 0xff6a1a, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false }));
    halo.scale.setScalar(1.2);
    core.add(halo);
    core.visible = false;
    ball = { core, halo };
  }
  root.add(ball.core);
  return ball;
}

export default {
  id: 'dragon',
  async play(ctx) {
    const { attacker: A, fx, clock } = ctx;
    const B = getBall(fx.root);
    await openCutIn(ctx);
    const target = targetPoint(ctx);
    lowAngle(ctx, A.root.position.clone(), 0.4);
    A.setFace('attack');
    A.pose('charge', 0.3);
    ctx.audio?.play('charge', { pan: ctx.side ? 0.4 : -0.4, rate: 0.8 });

    const handsMid = () => A.point('handL', V()).lerp(A.point('handR', V()), 0.5).add(V(A.dir * 0.15, 0.05, 0));
    B.core.visible = true;
    await during(ctx, 1.0, (dt, k, t) => {
      const p = handsMid();
      B.core.position.copy(p);
      const s = 0.3 + k * 1.1 + Math.sin(t * 30) * 0.05;
      B.core.scale.setScalar(s);
      B.halo.material.opacity = 0.6 + Math.sin(t * 20) * 0.2;
      if (Math.random() < 0.9) fx.glowDots(p, { count: 2, color: 0xffb040, color2: 0xff3a00, size: 0.14, speed: 1.2, spread: 0.3, gravity: -2.5, life: 0.7 });
      if (Math.random() < 0.25) fx.glowDots(V(A.root.position.x + (Math.random() - 0.5) * 1.6, 0.1, (Math.random() - 0.5) * 1.2), { count: 1, color: 0xff7a20, size: 0.12, gravity: -3, life: 1 });
    });

    // fire! a dragon-like winding blast
    sideView(ctx);
    A.pose('pushPalms', 0.08);
    A.anim.squash(1.15, 0.88);
    ctx.audio?.play('fire', { pan: ctx.side ? 0.3 : -0.3 });
    const start = handsMid();
    const end = target.clone();
    const head = V();
    const side = V(), prevHead = start.clone();
    const trail = fx.trail(() => head.clone().add(side.set(0, 0.32, 0)), () => head.clone().add(V(0, -0.32, 0)), 0xff7a20, 0.45);
    const trail2 = fx.trail(() => head.clone().add(V(0, 0.12, 0.2)), () => head.clone().add(V(0, -0.12, -0.2)), 0xfff0a0, 0.3);
    await during(ctx, 0.6, (dt, k, t) => {
      const e = k;
      head.lerpVectors(start, end, e);
      head.y += Math.sin(e * Math.PI * 3) * 0.55 * (1 - e) + Math.sin(e * Math.PI) * 0.4;
      head.z += Math.cos(e * Math.PI * 2.5) * 0.45 * (1 - e);
      B.core.position.copy(head);
      B.core.scale.setScalar(1.4 + Math.sin(t * 40) * 0.1);
      const vel = head.clone().sub(prevHead).multiplyScalar(-8);
      prevHead.copy(head);
      for (let i = 0; i < fx.n(5); i++) {
        fx.add.emit({ pos: head.clone().add(V((Math.random() - 0.5) * 0.3, (Math.random() - 0.5) * 0.3, (Math.random() - 0.5) * 0.3)), vel: vel.clone().add(V((Math.random() - 0.5) * 2, Math.random() * 1.5, (Math.random() - 0.5) * 2)), life: 0.5, size: [0.6, 0.15], color: 0xffd070, color2: 0xff2a00, alpha: [1, 0], drag: 2, gravity: -1.5, shape: 0 });
      }
      if (Math.random() < 0.5) fx.smoke(head, { count: 1, size: 0.6, life: 1, color: 0x3a2a20 });
    });
    trail.stop(); trail2.stop();
    B.core.visible = false;

    // fiery burst + dark smoke + scorch
    fx.mesh.sphere(target, { color: 0xffb040, from: 0.4, to: 3, dur: 0.35 });
    fx.mesh.glow(target, { color: 0xff6a1a, from: 1, to: 6, dur: 0.5 });
    fx.sparks(target, { count: 50, color: 0xffe08a, color2: 0xff3000, speed: 11 });
    fx.glowDots(target, { count: 30, color: 0xffc050, color2: 0xff2000, size: 0.45, speed: 4, life: 0.8, gravity: -1 });
    fx.smoke(target, { count: 18, size: 1.1, speed: 1.6, life: 2.2 });
    fx.mesh.ring(V(target.x, 0.06, target.z), { color: 0xff8a2a, from: 0.4, to: 4.5, dur: 0.5, axis: 'ground' });
    fx.mesh.decal(target.x, target.z, { kind: 'scorch', size: 2.4, dur: 7 });
    if (!ctx.preview) ctx.overlay.flash('#ffb060', 220, 0.6);
    ctx.audio?.play('impactBig', { pan: ctx.side ? -0.3 : 0.3 });
    const imp = ctx.impact();
    await clock.wait(0.5);
    A.pose('guard', 0.3);
    await clock.wait(0.3);
    await imp;
  },
};
