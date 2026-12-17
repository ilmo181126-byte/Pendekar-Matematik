// Arena 3: Gelanggang Malam (night). Pelita lanterns around the mat, fireflies, stars and a big moon.
import * as THREE from 'three';
import { ArenaBase, addSky, addLights, addMat, addGrass, Crowd, makeTree, glowSprite, MAT_HALF } from './common.js';
import { toonMaterial } from '../render/toon.js';
import { grassTexture, makeCanvas } from '../render/textures.js';

function flameTexture() {
  const c = makeCanvas(64, 128), g = c.getContext('2d');
  const grd = g.createRadialGradient(32, 90, 2, 32, 80, 50);
  grd.addColorStop(0, 'rgba(255,255,220,1)'); grd.addColorStop(0.3, 'rgba(255,200,80,0.95)'); grd.addColorStop(0.7, 'rgba(255,100,20,0.5)'); grd.addColorStop(1, 'rgba(255,60,0,0)');
  g.fillStyle = grd;
  g.beginPath(); g.moveTo(32, 4); g.quadraticCurveTo(62, 80, 32, 124); g.quadraticCurveTo(2, 80, 32, 4); g.fill();
  return new THREE.CanvasTexture(c);
}

export default {
  id: 'malam',
  nameKey: 'a_malam',
  preview: ['#1a2050', '#ffb347'],
  build() {
    const A = new ArenaBase();
    const s = A.scene;
    s.background = new THREE.Color(0x0b1030);
    s.fog = new THREE.Fog(0x0e1436, 25, 110);
    addSky(A, { top: 0x050818, mid: 0x1a2458, bottom: 0x0a0c18, sunDir: new THREE.Vector3(0.5, 0.45, -0.75), sunColor: 0xbfd0ff, sunSize: 0.5 });
    addLights(A, { sun: 0x9fb4ff, sunI: 1.5, sunPos: [6, 12, -8], sky: 0x3a4a90, ground: 0x10101a, hemiI: 0.9 });
    A.dustColor = 0x8a8aa0;

    const ground = new THREE.Mesh(new THREE.PlaneGeometry(160, 160), toonMaterial(0xffffff, { map: grassTexture('#2a4a3a', '#25423a'), rim: 0 }));
    ground.rotation.x = -Math.PI / 2; ground.position.y = -0.01; ground.receiveShadow = true; s.add(ground);
    addMat(A);

    // moon + glow
    const moonPos = new THREE.Vector3(40, 42, -110);
    const moon = new THREE.Mesh(new THREE.SphereGeometry(9, 32, 20), new THREE.MeshBasicMaterial({ color: new THREE.Color(1.6, 1.55, 1.3), fog: false }));
    moon.position.copy(moonPos); s.add(moon);
    const mg = glowSprite(0xaabbff, 60, 0.55); mg.position.copy(moonPos); mg.material.fog = false; s.add(mg);

    // stars
    const starGeo = new THREE.BufferGeometry();
    const sp = [];
    for (let i = 0; i < 900; i++) {
      const th = Math.random() * Math.PI * 2, ph = Math.random() * 1.2 + 0.05;
      const r = 160;
      sp.push(Math.cos(th) * Math.cos(ph) * r, Math.sin(ph) * r, Math.sin(th) * Math.cos(ph) * r);
    }
    starGeo.setAttribute('position', new THREE.Float32BufferAttribute(sp, 3));
    const starMat = new THREE.PointsMaterial({ color: 0xffffff, size: 1.4, sizeAttenuation: false, fog: false, transparent: true });
    const stars = new THREE.Points(starGeo, starMat);
    s.add(stars);
    A.onUpdate((dt, t) => { starMat.opacity = 0.75 + Math.sin(t * 2) * 0.15; });

    // pelita lanterns around the mat
    const flameTex = flameTexture();
    const bamboo = toonMaterial(0xb8a050);
    const flames = [];
    const spots = [];
    for (let i = 0; i < 10; i++) {
      const a = (i / 10) * Math.PI * 2 + 0.3;
      const x = Math.cos(a) * (MAT_HALF + 1.2) * 1.15, z = Math.sin(a) * (MAT_HALF + 1.0);
      if (z > 1.2) continue; // nothing between the camera and the fighters
      spots.push([x, z]);
    }
    spots.push([-5.6, 2.6], [5.6, 2.6]);
    spots.forEach(([x, z], i) => {
      const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.06, 1.6, 8), bamboo);
      pole.position.set(x, 0.8, z); pole.castShadow = true; s.add(pole);
      const cup = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.07, 0.16, 10), toonMaterial(0x6a4a2a));
      cup.position.set(x, 1.66, z); s.add(cup);
      const f = new THREE.Sprite(new THREE.SpriteMaterial({ map: flameTex, color: new THREE.Color(1.8, 1.4, 1.0), transparent: true, depthWrite: false, blending: THREE.AdditiveBlending }));
      f.scale.set(0.28, 0.5, 1); f.position.set(x, 1.95, z);
      s.add(f);
      const gl = glowSprite(0xff9a40, 1.6, 0.55); gl.position.set(x, 1.9, z); s.add(gl);
      flames.push({ f, gl, ph: Math.random() * 10 });
    });
    // a few real point lights (cheap: 3)
    const lamps = [];
    for (const [x, z] of [[-4.5, 0.6], [4.5, 0.6], [0, -4.2]]) {
      const l = new THREE.PointLight(0xffa050, 6, 12, 1.6);
      l.position.set(x, 2.1, z); s.add(l); lamps.push(l);
    }
    A.onUpdate((dt, t) => {
      for (const fl of flames) {
        const k = 1 + Math.sin(t * 13 + fl.ph) * 0.08 + Math.sin(t * 7.3 + fl.ph * 2) * 0.06;
        fl.f.scale.set(0.28 * k, 0.5 * (2 - k), 1);
        fl.gl.material.opacity = 0.45 + (k - 1) * 1.5;
      }
      lamps.forEach((l, i) => { l.intensity = 6 + Math.sin(t * 11 + i) * 0.6; });
    });

    // fireflies (instanced glow sprites as points)
    const ffCount = 70;
    const ffGeo = new THREE.BufferGeometry();
    const ffPos = new Float32Array(ffCount * 3), ffSeed = [];
    for (let i = 0; i < ffCount; i++) ffSeed.push({ x: (Math.random() - 0.5) * 26, y: 0.4 + Math.random() * 2.6, z: -9 + Math.random() * 12, ph: Math.random() * 10 });
    ffGeo.setAttribute('position', new THREE.BufferAttribute(ffPos, 3));
    const ffMat = new THREE.PointsMaterial({ color: new THREE.Color(1.6, 2.0, 0.6), size: 0.14, map: glowSprite(0xffffff, 1).material.map, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending });
    const ff = new THREE.Points(ffGeo, ffMat); ff.frustumCulled = false; s.add(ff);
    A.onUpdate((dt, t) => {
      for (let i = 0; i < ffCount; i++) {
        const f = ffSeed[i];
        ffPos[i * 3] = f.x + Math.sin(t * 0.4 + f.ph) * 1.5;
        ffPos[i * 3 + 1] = f.y + Math.sin(t * 0.9 + f.ph * 2) * 0.4;
        ffPos[i * 3 + 2] = f.z + Math.cos(t * 0.3 + f.ph) * 1.2;
      }
      ffGeo.attributes.position.needsUpdate = true;
      ffMat.opacity = 0.7 + Math.sin(t * 3) * 0.3;
    });

    // crowd on low benches
    const benchMat = toonMaterial(0x5a4030);
    const seats = [];
    for (let row = 0; row < 2; row++) {
      const z = -7 - row * 1.4;
      const b = new THREE.Mesh(new THREE.BoxGeometry(18, 0.35 + row * 0.35, 0.9), benchMat);
      b.position.set(0, (0.35 + row * 0.35) / 2, z); b.receiveShadow = true; s.add(b);
      for (let x = -8.6; x <= 8.6; x += 0.6) seats.push({ x: x + (Math.random() - 0.5) * 0.1, y: 0.35 + row * 0.35, z });
    }
    for (let i = 0; i < 30; i++) { const side = i % 2 ? 1 : -1; seats.push({ x: side * (7 + Math.random() * 3), y: 0, z: -3 + Math.random() * 4 }); }
    for (let i = seats.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [seats[i], seats[j]] = [seats[j], seats[i]]; }
    A.crowd = new Crowd(A, seats, { dim: 0.85 });

    // dark tree silhouettes
    [[-13, -11], [13, -12], [-19, -6], [19, -7], [-7, -18], [8, -19], [0, -22]].forEach(([x, z], i) => makeTree(A, x, z, { scale: 1.6 + (i % 3) * 0.3, leaf: 0x1f3a2a, trunk: 0x2a1a14, shape: i % 2 ? 'cone' : 'round' }));
    addGrass(A, { count: 2200, area: [-22, 22, -10, 4], base: 0x1a3020, tip: 0x3a6a48 });
    return A;
  },
};
