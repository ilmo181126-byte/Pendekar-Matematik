// Arena 2: Kampung (sunset). Wooden houses on stilts, coconut trees, warm orange sky, long shadows.
import * as THREE from 'three';
import { ArenaBase, addSky, addLights, addMat, addGrass, addClouds, addFlyers, Crowd, makeTree } from './common.js';
import { toonMaterial } from '../render/toon.js';
import { grassTexture, woodTexture, groundTexture } from '../render/textures.js';

function house(A, x, z, rotY = 0, scale = 1) {
  const g = new THREE.Group();
  g.position.set(x, 0, z); g.rotation.y = rotY; g.scale.setScalar(scale);
  const wood = toonMaterial(0xffffff, { map: woodTexture('#9a6a3c') });
  const dark = toonMaterial(0xffffff, { map: woodTexture('#6b4526', 'wood2') });
  // stilts
  for (const sx of [-2, 0, 2]) for (const sz of [-1.4, 1.4]) {
    const st = new THREE.Mesh(new THREE.CylinderGeometry(0.1, 0.12, 1.6, 7), dark);
    st.position.set(sx, 0.8, sz); st.castShadow = true; g.add(st);
  }
  const body = new THREE.Mesh(new THREE.BoxGeometry(4.6, 2.2, 3.2), wood);
  body.position.y = 2.7; body.castShadow = true; body.receiveShadow = true; g.add(body);
  // roof (prism)
  const roofGeo = new THREE.CylinderGeometry(0.01, 2.6, 1.8, 4, 1);
  const roof = new THREE.Mesh(roofGeo, toonMaterial(0x7a3424));
  roof.rotation.y = Math.PI / 4; roof.scale.set(1.45, 1, 0.95);
  roof.position.y = 4.7; roof.castShadow = true; g.add(roof);
  // windows (warm glow at sunset)
  const win = toonMaterial(0xffc66b, { emissive: 0x7a3a00 });
  for (const wx of [-1.2, 1.2]) {
    const w = new THREE.Mesh(new THREE.PlaneGeometry(0.8, 0.8), win);
    w.position.set(wx, 2.8, 1.61); g.add(w);
    const shutter = new THREE.Mesh(new THREE.PlaneGeometry(0.4, 0.85), dark);
    shutter.position.set(wx - 0.62, 2.8, 1.62); shutter.rotation.y = 0.5; g.add(shutter);
  }
  // stairs
  for (let i = 0; i < 5; i++) {
    const st = new THREE.Mesh(new THREE.BoxGeometry(0.9, 0.08, 0.35), dark);
    st.position.set(0, 0.3 + i * 0.3, 1.9 + (4 - i) * 0.3); st.castShadow = true; g.add(st);
  }
  // verandah railing
  const rail = new THREE.Mesh(new THREE.BoxGeometry(4.6, 0.08, 0.08), dark);
  rail.position.set(0, 2.1, 1.8); g.add(rail);
  A.scene.add(g);
}

function coconut(A, x, z, h = 6, lean = 0.2) {
  const g = new THREE.Group(); g.position.set(x, 0, z);
  const trunkMat = toonMaterial(0x8a6a48);
  const segs = 8;
  let px = 0, py = 0;
  for (let i = 0; i < segs; i++) {
    const s = new THREE.Mesh(new THREE.CylinderGeometry(0.16 - i * 0.008, 0.2 - i * 0.008, h / segs + 0.05, 7), trunkMat);
    const bend = lean * Math.pow(i / segs, 1.6);
    px = Math.sin(bend) * (i * h / segs);
    s.position.set(px, py + h / segs / 2, 0); s.rotation.z = -bend * 1.2;
    s.castShadow = true; g.add(s);
    py += h / segs;
  }
  const crown = new THREE.Group(); crown.position.set(px, py, 0); g.add(crown);
  const frondMat = toonMaterial(0x3f8a34, { side: THREE.DoubleSide });
  const frondGeo = new THREE.PlaneGeometry(0.55, 2.6, 1, 6);
  frondGeo.translate(0, 1.3, 0);
  const fp = frondGeo.attributes.position;
  for (let i = 0; i < fp.count; i++) {
    const y = fp.getY(i) / 2.6;
    fp.setX(i, fp.getX(i) * Math.sin(y * Math.PI) * 1.2);
    fp.setZ(i, -y * y * 1.1);
  }
  frondGeo.computeVertexNormals();
  for (let i = 0; i < 8; i++) {
    const f = new THREE.Mesh(frondGeo, frondMat);
    f.rotation.set(1.2, (i / 8) * Math.PI * 2, 0, 'YXZ');
    f.castShadow = true; crown.add(f);
  }
  for (let i = 0; i < 3; i++) {
    const c = new THREE.Mesh(new THREE.SphereGeometry(0.16, 8, 6), toonMaterial(0x5a4020));
    c.position.set(Math.cos(i * 2.1) * 0.2, -0.15, Math.sin(i * 2.1) * 0.2); crown.add(c);
  }
  A.scene.add(g);
  const ph = Math.random() * 10;
  A.onUpdate((dt, t) => { crown.rotation.z = Math.sin(t * 0.9 + ph) * 0.06; crown.rotation.x = Math.sin(t * 1.3 + ph) * 0.04; });
}

export default {
  id: 'kampung',
  nameKey: 'a_kampung',
  preview: ['#ff9a4a', '#8a5a30'],
  build() {
    const A = new ArenaBase();
    const s = A.scene;
    s.background = new THREE.Color(0xffa860);
    s.fog = new THREE.Fog(0xf0a070, 30, 120);
    const sunDir = new THREE.Vector3(-0.85, 0.12, -0.5);
    addSky(A, { top: 0x4a3a8a, mid: 0xffa25a, bottom: 0xa86a40, sunDir, sunColor: 0xffd08a, sunSize: 1.6 });
    addLights(A, { sun: 0xffb070, sunI: 3.0, sunPos: [-11, 3.2, -6.5], sky: 0xffc8a0, ground: 0x5a3a30, hemiI: 1.15 });
    A.dustColor = 0xc9a070;

    const ground = new THREE.Mesh(new THREE.PlaneGeometry(160, 160), toonMaterial(0xffffff, { map: grassTexture('#8a9a40', '#7a8c38'), rim: 0 }));
    ground.rotation.x = -Math.PI / 2; ground.position.y = -0.01; ground.receiveShadow = true; s.add(ground);
    // sandy yard around the mat
    const yard = new THREE.Mesh(new THREE.CircleGeometry(9, 40), toonMaterial(0xffffff, { map: groundTexture('#c9a070', 'yard'), rim: 0 }));
    yard.rotation.x = -Math.PI / 2; yard.position.y = -0.005; yard.receiveShadow = true; s.add(yard);
    addMat(A);

    house(A, -8, -11, 0.15); house(A, 0.5, -13.5, 0); house(A, 9, -11.5, -0.2); house(A, -17, -14, 0.3, 1.1); house(A, 18, -15, -0.35, 1.1);
    [[-12, -6, 7, 0.3], [12.5, -6.5, 6.5, -0.35], [-4.5, -9, 7.5, 0.15], [5, -9.5, 6.8, -0.2], [-20, -6, 6, 0.3], [21, -7, 6.5, -0.3], [-14, -19, 7, 0.2], [14, -20, 7.5, -0.2]]
      .forEach(([x, z, h, l]) => coconut(A, x, z, h, l));
    makeTree(A, -24, -16, { scale: 1.8, leaf: 0x4a7a30 });
    makeTree(A, 25, -18, { scale: 2, leaf: 0x4a7a30 });

    // villagers sitting/standing around
    const seats = [];
    for (let i = 0; i < 120; i++) {
      const a = Math.PI * (1.05 + Math.random() * 0.9);
      const r = 6 + Math.random() * 2.6;
      seats.push({ x: Math.cos(a) * r * 1.5, y: 0, z: Math.sin(a) * r * 0.9 - 1 });
    }
    // some on the verandahs
    for (let i = 0; i < 18; i++) seats.push({ x: [-8, 0.5, 9][i % 3] + (Math.random() - 0.5) * 3.4, y: 1.6, z: [-11, -13.5, -11.5][i % 3] + 1.75 });
    A.crowd = new Crowd(A, seats, { dim: 0.95 });

    // sea glint far away
    const sea = new THREE.Mesh(new THREE.PlaneGeometry(400, 60), toonMaterial(0xff9060, { rim: 0 }));
    sea.rotation.x = -Math.PI / 2; sea.position.set(0, -0.3, -75); s.add(sea);

    addClouds(A, { count: 7, color: 0xffc0a0, speed: 0.4 });
    addFlyers(A, { kind: 'bird', count: 6, color: 0x2a1a20 });
    addGrass(A, { count: 2600, area: [-24, 24, -10, 4], avoid: 9, base: 0x5a6a28, tip: 0xc9c060 });
    return A;
  },
};
