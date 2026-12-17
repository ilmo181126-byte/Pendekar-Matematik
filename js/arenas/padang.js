// Arena 1: Padang Sekolah (day). Blue mat, green field with red/white boundary lines, rolling hills,
// beige stands full of cheering spectators, low-poly trees and a Jalur Gemilang on a pole.
import * as THREE from 'three';
import { ArenaBase, addSky, addLights, addMat, addGrass, makeTree, addFlag, addClouds, addHills, addFlyers, Crowd } from './common.js';
import { toonMaterial } from '../render/toon.js';
import { grassTexture, wallTexture } from '../render/textures.js';

export default {
  id: 'padang',
  nameKey: 'a_padang',
  preview: ['#7cc4ff', '#5cae4a'],
  build() {
    const A = new ArenaBase();
    const s = A.scene;
    s.background = new THREE.Color(0x9fd4ff);
    s.fog = new THREE.Fog(0xcfe8ff, 40, 140);
    addSky(A, { top: 0x3f8fe0, mid: 0xbfe2ff, bottom: 0x8fbf70, sunDir: new THREE.Vector3(0.4, 0.6, -0.6), sunColor: 0xfff2c8, sunSize: 1 });
    addLights(A, { sun: 0xfff1dc, sunI: 2.7, sunPos: [5, 11, 7], sky: 0xcfe6ff, ground: 0x6a8a4a, hemiI: 1.25 });
    A.dustColor = 0xd8ccb4;

    // field
    const field = new THREE.Mesh(new THREE.PlaneGeometry(160, 160), toonMaterial(0xffffff, { map: grassTexture(), rim: 0 }));
    field.rotation.x = -Math.PI / 2; field.position.y = -0.01; field.receiveShadow = true;
    s.add(field);
    addMat(A);

    // boundary lines (red and white) behind the mat
    const lineMat = toonMaterial(0xffffff, { rim: 0 }), redMat = toonMaterial(0xd8323a, { rim: 0 });
    const line = (w, d, x, z, m) => { const l = new THREE.Mesh(new THREE.PlaneGeometry(w, d), m); l.rotation.x = -Math.PI / 2; l.position.set(x, 0.005, z); l.receiveShadow = true; s.add(l); };
    line(30, 0.12, 0, -6.2, lineMat); line(30, 0.12, 0, -6.6, redMat);
    line(0.12, 14, -13, -1, lineMat); line(0.12, 14, 13, -1, lineMat);
    line(30, 0.12, 0, 6.5, lineMat);
    // small corner cones
    const coneM = toonMaterial(0xff7a1a);
    for (const x of [-12.5, 12.5]) for (const z of [-6.2, 6.2]) { const c = new THREE.Mesh(new THREE.ConeGeometry(0.15, 0.4, 10), coneM); c.position.set(x, 0.2, z); c.castShadow = true; s.add(c); }

    // stands (3 tiers) behind the field
    const wall = toonMaterial(0xffffff, { map: wallTexture('#eadbb8') });
    const tierMat = toonMaterial(0xffffff, { map: wallTexture('#d9c49a', 'tier') });
    const seats = [];
    const standZ = -10.5, standW = 22;
    for (let t = 0; t < 3; t++) {
      const step = new THREE.Mesh(new THREE.BoxGeometry(standW, 0.55 * (t + 1), 1.3), t % 2 ? tierMat : wall);
      step.position.set(0, 0.275 * (t + 1), standZ - t * 1.3);
      step.receiveShadow = true; step.castShadow = true;
      s.add(step);
      for (let x = -standW / 2 + 0.5; x < standW / 2 - 0.3; x += 0.62) seats.push({ x: x + (Math.random() - 0.5) * 0.15, y: 0.55 * (t + 1), z: standZ - t * 1.3 + (Math.random() - 0.5) * 0.2 });
    }
    // roof
    const roofMat = toonMaterial(0x2e6fb8);
    const roof = new THREE.Mesh(new THREE.BoxGeometry(standW + 1, 0.15, 4.6), roofMat);
    roof.position.set(0, 4.4, standZ - 1.4); roof.rotation.x = 0.12; roof.castShadow = true; s.add(roof);
    for (const x of [-standW / 2, 0, standW / 2]) {
      const p = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.08, 4.4, 8), toonMaterial(0xdddde5));
      p.position.set(x, 2.2, standZ - 3); s.add(p);
    }
    // side spectators on the grass
    for (let i = 0; i < 40; i++) {
      const side = i % 2 ? 1 : -1;
      seats.push({ x: side * (8 + Math.random() * 4), y: 0, z: -4 + Math.random() * 5 });
    }
    // shuffle seats so lower quality removes evenly
    for (let i = seats.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [seats[i], seats[j]] = [seats[j], seats[i]]; }
    A.crowd = new Crowd(A, seats);

    // school building far behind
    const school = new THREE.Mesh(new THREE.BoxGeometry(26, 6, 4), toonMaterial(0xffffff, { map: wallTexture('#f2e6c8', 'school') }));
    school.position.set(-6, 3, -24); s.add(school);
    const sRoof = new THREE.Mesh(new THREE.CylinderGeometry(0.01, 3.2, 2, 4, 1), toonMaterial(0xb8463a));
    sRoof.scale.set(9.5, 1, 1.2); sRoof.rotation.y = Math.PI / 4; sRoof.position.set(-6, 7, -24);
    s.add(sRoof);
    const winMat = toonMaterial(0x7cc4ff, { rim: 0.2 });
    for (let r = 0; r < 2; r++) for (let c = 0; c < 9; c++) {
      const w = new THREE.Mesh(new THREE.PlaneGeometry(1.4, 1.1), winMat);
      w.position.set(-17 + c * 2.75, 1.7 + r * 2.4, -21.98); s.add(w);
    }

    addHills(A);
    // trees
    const treeSpots = [[-11, -7.5], [11.5, -7.8], [-15, -3], [15.5, -2.5], [-19, -10], [19, -11], [-8, -16], [10, -17], [16, -16]];
    treeSpots.forEach(([x, z], i) => makeTree(A, x, z, { scale: 1.3 + (i % 3) * 0.25, leaf: [0x4d9a3a, 0x5aac44, 0x3f8a34][i % 3] }));

    addFlag(A, 6.5, -8.2, { height: 5.5 });
    addClouds(A, { count: 8 });
    addFlyers(A, { kind: 'bird', count: 4 });
    addFlyers(A, { kind: 'butterfly', count: 4, area: [-9, 9, 0.6, 2.2, -5, 2] });
    addGrass(A, { count: 3200, area: [-22, 22, -9.5, 7], base: 0x3f8f34, tip: 0xa8e070 });
    return A;
  },
};
