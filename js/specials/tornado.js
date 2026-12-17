// TORNADO KICK! A swirling green tornado (twisted cone, scrolling texture, leaves, sparkles) lifts the fighter
// into a spinning kick; a green energy dome bursts around the opponent.
import * as THREE from 'three';
import { makeCanvas } from '../render/textures.js';
import { openCutIn, lowAngle, sideView, during, targetPoint, V } from './common.js';

let tornado = null;
function getTornado(root) {
  if (tornado) { root.add(tornado.group); return tornado; }
  const c = makeCanvas(128, 256), g = c.getContext('2d');
  g.fillStyle = 'rgba(0,0,0,0)'; g.fillRect(0, 0, 128, 256);
  for (let i = 0; i < 14; i++) {
    const x = Math.random() * 128, w = 6 + Math.random() * 18;
    const grd = g.createLinearGradient(x - w, 0, x + w, 0);
    grd.addColorStop(0, 'rgba(255,255,255,0)'); grd.addColorStop(0.5, `rgba(255,255,255,${0.4 + Math.random() * 0.6})`); grd.addColorStop(1, 'rgba(255,255,255,0)');
    g.fillStyle = grd; g.fillRect(x - w, 0, w * 2, 256);
  }
  const fade = g.createLinearGradient(0, 0, 0, 256);
  fade.addColorStop(0, 'rgba(0,0,0,1)'); fade.addColorStop(0.15, 'rgba(0,0,0,0)'); fade.addColorStop(0.85, 'rgba(0,0,0,0)'); fade.addColorStop(1, 'rgba(0,0,0,1)');
  g.globalCompositeOperation = 'destination-out'; g.fillStyle = fade; g.fillRect(0, 0, 128, 256);
  const tex = new THREE.CanvasTexture(c);
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  const layers = [];
  const group = new THREE.Group();
  const geo = new THREE.CylinderGeometry(1.2, 0.35, 3.2, 28, 8, true);
  // twist the cone
  const p = geo.attributes.position;
  for (let i = 0; i < p.count; i++) {
    const y = p.getY(i), a = (y + 1.6) * 0.7, x = p.getX(i), z = p.getZ(i);
    p.setX(i, x * Math.cos(a) - z * Math.sin(a)); p.setZ(i, x * Math.sin(a) + z * Math.cos(a));
  }
  geo.translate(0, 1.6, 0);
  for (const [scale, col, op] of [[1, 0x2fd860, 0.42], [0.72, 0x9dff7a, 0.3], [1.15, 0x169c48, 0.28]]) {
    const t = tex.clone(); t.needsUpdate = true; t.repeat.set(2, 1);
    const m = new THREE.Mesh(geo, new THREE.MeshBasicMaterial({ map: t, color: col, transparent: true, opacity: op, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide }));
    m.scale.set(scale, 1, scale);
    m.userData.op = op;
    group.add(m); layers.push(m);
  }
  group.visible = false;
  root.add(group);
  tornado = { group, layers };
  return tornado;
}

export default {
  id: 'tornado',
  async play(ctx) {
    const { attacker: A, fx, clock } = ctx;
    const T = getTornado(fx.root);
    await openCutIn(ctx);
    const target = targetPoint(ctx);
    lowAngle(ctx, A.root.position.clone(), 0.35);
    ctx.audio?.play('whoosh', { pan: ctx.side ? 0.4 : -0.4, rate: 0.6 });
    ctx.audio?.play('wind', { pan: ctx.side ? 0.4 : -0.4 });

    // tornado rises around the attacker
    T.group.visible = true;
    T.group.position.copy(A.root.position);
    A.setFace('attack');
    A.pose('tuck', 0.25);
    let spin = 0;
    const baseRot = A.root.rotation.y;
    await during(ctx, 0.9, (dt, k, t) => {
      T.group.position.x = A.root.position.x;
      T.group.scale.set(0.3 + k * 0.8, 0.2 + k * 0.9, 0.3 + k * 0.8);
      T.layers.forEach((m, i) => { m.rotation.y += dt * (8 + i * 3); m.material.map.offset.y -= dt * (1.5 + i); m.material.opacity = m.userData.op * Math.min(1, k * 2); });
      spin += dt * (6 + k * 20);
      A.root.rotation.y = baseRot + spin;
      A.airY = k * k * 1.4;
      if (Math.random() < 0.6) fx.leaves(V(A.root.position.x, 0.3, A.root.position.z), { count: 2, speed: 2.5, spread: 0.8 });
      if (Math.random() < 0.5) fx.glowDots(V(A.root.position.x + (Math.random() - 0.5) * 1.5, Math.random() * 2.5, (Math.random() - 0.5) * 1.5), { count: 1, color: 0xbaff9a, size: 0.18, gravity: -2 });
    });

    // spinning kick across to the opponent
    sideView(ctx);
    A.pose('sabitKick', 0.12);
    const trail = A.trailOn('footR', 0x9dff7a, 0.3);
    const endX = ctx.defender.root.position.x - A.dir * 0.8;
    A.moveTo(endX, 0.35, { ease: 'in', dust: false });
    await during(ctx, 0.35, (dt, k) => {
      spin += dt * 28;
      A.root.rotation.y = baseRot + spin;
      T.group.position.x = A.root.position.x;
      A.airY = 1.4 - k * 0.9;
      T.layers.forEach((m, i) => { m.rotation.y += dt * (10 + i * 3); m.material.map.offset.y -= dt * 2; });
      fx.leaves(V(A.root.position.x, A.airY + 0.5, 0), { count: 1, speed: 3 });
    });
    A.root.rotation.y = baseRot;
    trail.stop();

    // impact: green energy dome bursts around the opponent
    fx.mesh.dome(V(target.x, 0, target.z), { color: 0x6dff8a, from: 0.4, to: 4.2, dur: 0.7, opacity: 0.85 });
    fx.mesh.ring(V(target.x, 0.06, target.z), { color: 0xaaffaa, from: 0.4, to: 5, dur: 0.6, axis: 'ground' });
    fx.leaves(target, { count: 30, speed: 6, spread: 0.4 });
    fx.glowDots(target, { count: 24, color: 0xd8ffb0, size: 0.25, speed: 4 });
    fx.hit(target, { color: 0x6dff8a, big: true });
    fx.mesh.decal(target.x, target.z, { kind: 'crack', size: 2.2 });
    ctx.audio?.play('impactBig', { pan: ctx.side ? -0.3 : 0.3 });
    const imp = ctx.impact();

    // tornado fades, fighter lands
    during(ctx, 0.5, (dt, k) => {
      T.layers.forEach((m) => { m.material.opacity = m.userData.op * (1 - k); m.rotation.y += dt * 10; });
      T.group.scale.y = 1.1 + k * 0.6;
    }).then(() => { T.group.visible = false; });
    await during(ctx, 0.25, (dt, k) => { A.airY = 0.5 * (1 - k); });
    A.airY = 0;
    A._land();
    A.pose('guard', 0.25);
    await clock.wait(0.35);
    await A.moveTo(A.homeX, 0.45, { ease: 'inout' });
    await imp;
  },
};
