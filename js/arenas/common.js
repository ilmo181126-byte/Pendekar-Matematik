// Shared arena building blocks: sky, lights, mat, instanced grass + crowd, trees, flag, clouds, birds, butterflies.
import * as THREE from 'three';
import { toonMaterial } from '../render/toon.js';
import { matTexture, flagTexture, leafTexture, radialTexture } from '../render/textures.js';

export const MAT_HALF = 3.2;
const rnd = (a, b) => a + Math.random() * (b - a);

export class ArenaBase {
  constructor() {
    this.scene = new THREE.Scene();
    this.updaters = [];
    this.time = { value: 0 };
    this.wind = { value: 1 };
    this.excite = 0;
    this.dustColor = 0xd8ccb4;
  }
  onUpdate(fn) { this.updaters.push(fn); }
  update(dt) {
    this.time.value += dt;
    this.excite = Math.max(0, this.excite - dt * 0.6);
    for (const fn of this.updaters) fn(dt, this.time.value, this.excite);
  }
  cheer(amount = 1) { this.excite = Math.min(1.5, this.excite + amount); }
  setQuality(preset) {
    if (this.grass) this.grass.count = Math.min(this.grass.userData.max, preset.grass);
    if (this.crowd) this.crowd.setCount(preset.crowd);
    if (this.sun) {
      this.sun.castShadow = preset.shadows;
      this.sun.shadow.mapSize.set(preset.shadowMap, preset.shadowMap);
      if (this.sun.shadow.map) { this.sun.shadow.map.dispose(); this.sun.shadow.map = null; }
    }
  }
}

/** Gradient sky dome. */
export function addSky(arena, { top, mid, bottom, sunDir = null, sunColor = 0xffffff, sunSize = 0 }) {
  const mat = new THREE.ShaderMaterial({
    side: THREE.BackSide, depthWrite: false, fog: false,
    uniforms: {
      cTop: { value: new THREE.Color(top) }, cMid: { value: new THREE.Color(mid) }, cBot: { value: new THREE.Color(bottom) },
      sunDir: { value: (sunDir || new THREE.Vector3(0, 1, 0)).clone().normalize() }, sunColor: { value: new THREE.Color(sunColor) }, sunSize: { value: sunSize },
    },
    vertexShader: 'varying vec3 vDir; void main(){ vDir = normalize(position); gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.0); }',
    fragmentShader: `uniform vec3 cTop, cMid, cBot, sunColor, sunDir; uniform float sunSize; varying vec3 vDir;
      void main(){ float h = vDir.y;
        vec3 c = h > 0.0 ? mix(cMid, cTop, smoothstep(0.0, 0.55, h)) : mix(cMid, cBot, smoothstep(0.0, 0.25, -h));
        float s = max(dot(normalize(vDir), sunDir), 0.0);
        c += sunColor * (pow(s, 400.0) * 2.5 * sunSize + pow(s, 8.0) * 0.35 * sunSize);
        gl_FragColor = vec4(c, 1.0);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`,
  });
  const sky = new THREE.Mesh(new THREE.SphereGeometry(180, 32, 16), mat);
  sky.renderOrder = -10;
  arena.scene.add(sky);
  return sky;
}

/** Sun (shadow-casting directional light) + hemisphere fill. */
export function addLights(arena, { sun = 0xffffff, sunI = 2.6, sunPos = [6, 10, 6], sky = 0xbfdcff, ground = 0x6b5a40, hemiI = 1.3 }) {
  const hemi = new THREE.HemisphereLight(sky, ground, hemiI);
  arena.scene.add(hemi);
  const light = new THREE.DirectionalLight(sun, sunI);
  light.position.set(...sunPos);
  light.castShadow = true;
  const s = light.shadow;
  s.mapSize.set(2048, 2048);
  s.camera.left = -7; s.camera.right = 7; s.camera.top = 7; s.camera.bottom = -7;
  s.camera.near = 0.5; s.camera.far = 50;
  s.bias = -0.0005; s.normalBias = 0.02; s.radius = 4;
  arena.scene.add(light, light.target);
  arena.sun = light; arena.hemi = hemi;
  return light;
}

/** The silat mat: blue square, red border band, white centre circle with emblem. */
export function addMat(arena, opts = {}) {
  const size = MAT_HALF * 2;
  const tex = matTexture(opts);
  const top = toonMaterial(0xffffff, { map: tex, rim: 0 });
  const side = toonMaterial(opts.sideColor ?? 0xb52430, { rim: 0 });
  const mat = new THREE.Mesh(new THREE.BoxGeometry(size, 0.08, size), [side, side, top, side, side, side]);
  mat.position.y = -0.04 + 0.0;
  mat.receiveShadow = true;
  mat.userData.outline = false;
  arena.scene.add(mat);
  return mat;
}

/** Instanced grass blades that sway in the wind (shader). */
export function addGrass(arena, { count = 3200, area, avoid = MAT_HALF + 0.3, base = 0x3f8f34, tip = 0x9bd86a, height = 0.32 }) {
  const geo = new THREE.PlaneGeometry(0.07, height, 1, 3);
  geo.translate(0, height / 2, 0);
  const pos = geo.attributes.position;
  const colors = [];
  const cb = new THREE.Color(base), ct = new THREE.Color(tip);
  for (let i = 0; i < pos.count; i++) {
    const y = pos.getY(i) / height;
    pos.setX(i, pos.getX(i) * (1 - y * 0.85));
    const c = cb.clone().lerp(ct, y);
    colors.push(c.r, c.g, c.b);
  }
  geo.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3));
  const mat = new THREE.MeshLambertMaterial({ vertexColors: true, side: THREE.DoubleSide });
  const time = arena.time, H = height.toFixed(3);
  mat.onBeforeCompile = (sh) => {
    sh.uniforms.uTime = time;
    sh.vertexShader = sh.vertexShader
      .replace('#include <common>', '#include <common>\nuniform float uTime;')
      .replace('#include <begin_vertex>', `#include <begin_vertex>
        float hh = position.y / ${H};
        vec3 ip = vec3(instanceMatrix[3][0], instanceMatrix[3][1], instanceMatrix[3][2]);
        float w = sin(uTime * 1.7 + ip.x * 0.6 + ip.z * 0.4) * 0.09 + sin(uTime * 3.3 + ip.x * 1.7) * 0.03;
        transformed.x += w * hh * hh; transformed.z += w * 0.6 * hh * hh;`);
  };
  mat.customProgramCacheKey = () => 'grass' + H;
  const mesh = new THREE.InstancedMesh(geo, mat, count);
  const m = new THREE.Matrix4(), q = new THREE.Quaternion(), s = new THREE.Vector3(), p = new THREE.Vector3();
  let i = 0, guard = 0;
  while (i < count && guard++ < count * 10) {
    const x = rnd(area[0], area[1]), z = rnd(area[2], area[3]);
    if (Math.abs(x) < avoid && Math.abs(z) < avoid) continue;
    // denser near the camera band
    p.set(x, 0, z);
    q.setFromAxisAngle(new THREE.Vector3(0, 1, 0), Math.random() * Math.PI);
    const sc = rnd(0.6, 1.3);
    s.set(sc, sc * rnd(0.7, 1.3), sc);
    m.compose(p, q, s);
    mesh.setMatrixAt(i++, m);
  }
  mesh.userData.max = i;
  mesh.count = i;
  mesh.frustumCulled = false;
  mesh.receiveShadow = false;
  arena.scene.add(mesh);
  arena.grass = mesh;
  return mesh;
}

/** Low-poly tree with swaying canopy. */
export function makeTree(arena, x, z, { scale = 1, leaf = 0x4d9a3a, trunk = 0x7a5233, shape = 'round' } = {}) {
  const g = new THREE.Group();
  g.position.set(x, 0, z); g.scale.setScalar(scale);
  const trunkM = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.2, 1.6, 7), toonMaterial(trunk));
  trunkM.position.y = 0.8; trunkM.castShadow = true;
  g.add(trunkM);
  const canopy = new THREE.Group(); canopy.position.y = 1.5; g.add(canopy);
  const lm = toonMaterial(0xffffff, { map: leafTexture('#' + new THREE.Color(leaf).getHexString()) });
  const blobs = shape === 'cone' ? [[0, 0.6, 0, 1.0, 1.6]] : [[0, 0.5, 0, 1.0], [0.55, 0.25, 0.1, 0.7], [-0.5, 0.3, -0.1, 0.75], [0.1, 1.0, 0, 0.7]];
  for (const b of blobs) {
    const geo = shape === 'cone' ? new THREE.ConeGeometry(b[3], b[4], 7) : new THREE.IcosahedronGeometry(b[3], 1);
    const m = new THREE.Mesh(geo, lm);
    m.position.set(b[0], b[1], b[2]);
    m.castShadow = true;
    canopy.add(m);
  }
  arena.scene.add(g);
  const ph = Math.random() * 10;
  arena.onUpdate((dt, t) => {
    canopy.rotation.z = Math.sin(t * 1.1 + ph) * 0.04;
    canopy.rotation.x = Math.sin(t * 0.8 + ph * 1.3) * 0.03;
  });
  return g;
}

/** Waving flag on a pole. */
export function addFlag(arena, x, z, { height = 5, texture = flagTexture(), w = 1.8, h = 0.9 } = {}) {
  const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.05, height, 8), toonMaterial(0xdddde5));
  pole.position.set(x, height / 2, z); pole.castShadow = true;
  const knob = new THREE.Mesh(new THREE.SphereGeometry(0.08, 10, 8), toonMaterial(0xffd23f));
  knob.position.set(x, height + 0.05, z);
  arena.scene.add(pole, knob);
  const geo = new THREE.PlaneGeometry(w, h, 24, 8);
  geo.translate(w / 2, 0, 0);
  const mat = toonMaterial(0xffffff, { map: texture, side: THREE.DoubleSide, rim: 0.3 });
  const time = arena.time;
  const base = mat.onBeforeCompile;
  mat.onBeforeCompile = (sh) => {
    base(sh);
    sh.uniforms.uTime = time;
    sh.vertexShader = sh.vertexShader
      .replace('#include <common>', '#include <common>\nuniform float uTime;')
      .replace('#include <begin_vertex>', `#include <begin_vertex>
        float fx = position.x / ${w.toFixed(2)};
        transformed.z += sin(position.x * 3.2 - uTime * 6.0) * 0.12 * fx + sin(position.y * 2.0 + uTime * 3.0) * 0.03 * fx;
        transformed.y += sin(position.x * 2.0 - uTime * 4.0) * 0.03 * fx - fx * fx * 0.06;`);
  };
  mat.customProgramCacheKey = () => 'flag';
  const flag = new THREE.Mesh(geo, mat);
  flag.position.set(x + 0.04, height - h / 2 - 0.1, z);
  flag.castShadow = true;
  arena.scene.add(flag);
  return flag;
}

/** Puffy clouds drifting across the sky. */
export function addClouds(arena, { count = 7, color = 0xffffff, y = [14, 24], z = [-90, -40], opacity = 1, speed = 0.6 } = {}) {
  const mat = toonMaterial(color, { rim: 0.6 });
  if (opacity < 1) { mat.transparent = true; mat.opacity = opacity; }
  const clouds = [];
  for (let i = 0; i < count; i++) {
    const c = new THREE.Group();
    const n = 4 + Math.floor(Math.random() * 3);
    for (let k = 0; k < n; k++) {
      const s = new THREE.Mesh(new THREE.IcosahedronGeometry(rnd(1.6, 3), 1), mat);
      s.position.set(k * 2.2 - n, rnd(-0.5, 0.8), rnd(-1, 1));
      s.scale.y = 0.65;
      c.add(s);
    }
    c.position.set(rnd(-80, 80), rnd(y[0], y[1]), rnd(z[0], z[1]));
    c.userData.speed = speed * rnd(0.6, 1.4);
    arena.scene.add(c);
    clouds.push(c);
  }
  arena.onUpdate((dt) => {
    for (const c of clouds) {
      c.position.x += c.userData.speed * dt;
      if (c.position.x > 90) c.position.x = -90;
    }
  });
  return clouds;
}

/** Hills: big flattened spheres in the distance. */
export function addHills(arena, colors = [0x6fb85a, 0x5ca34c, 0x82c46a], z = -55) {
  for (let i = 0; i < 7; i++) {
    const m = new THREE.Mesh(new THREE.SphereGeometry(rnd(14, 26), 24, 12), toonMaterial(colors[i % colors.length], { rim: 0.2 }));
    m.scale.y = rnd(0.25, 0.4);
    m.position.set(-75 + i * 25 + rnd(-6, 6), -2, z + rnd(-12, 8));
    arena.scene.add(m);
  }
}

/** Little flapping birds (V shapes) or butterflies crossing the scene. */
export function addFlyers(arena, { kind = 'bird', count = 4, color = 0x333344, area = [-30, 30, 8, 16, -30, -12] } = {}) {
  const wingGeo = new THREE.PlaneGeometry(kind === 'bird' ? 0.5 : 0.14, kind === 'bird' ? 0.14 : 0.12);
  wingGeo.translate(kind === 'bird' ? 0.25 : 0.07, 0, 0);
  const mats = [0xffd23f, 0xff7ab8, 0x9be7ff, 0xffffff];
  const flyers = [];
  for (let i = 0; i < count; i++) {
    const m = toonMaterial(kind === 'bird' ? color : mats[i % mats.length], { side: THREE.DoubleSide, rim: 0.3 });
    const g = new THREE.Group();
    const l = new THREE.Mesh(wingGeo, m), r = new THREE.Mesh(wingGeo, m);
    r.rotation.y = Math.PI;
    g.add(l, r);
    g.position.set(rnd(area[0], area[1]), rnd(area[2], area[3]), rnd(area[4], area[5]));
    g.userData = { l, r, ph: Math.random() * 10, sp: rnd(1.5, 3) * (kind === 'bird' ? 1.5 : 0.5), dir: Math.random() < 0.5 ? 1 : -1, y0: g.position.y };
    g.rotation.y = g.userData.dir > 0 ? 0 : Math.PI;
    arena.scene.add(g);
    flyers.push(g);
  }
  arena.onUpdate((dt, t) => {
    for (const f of flyers) {
      const u = f.userData;
      const flap = Math.sin(t * (kind === 'bird' ? 9 : 16) + u.ph) * (kind === 'bird' ? 0.6 : 1.1);
      u.l.rotation.x = 0; u.l.rotation.z = flap; u.r.rotation.z = -flap;
      f.position.x += u.dir * u.sp * dt;
      f.position.y = u.y0 + Math.sin(t * (kind === 'bird' ? 0.7 : 2.2) + u.ph) * (kind === 'bird' ? 0.6 : 0.4);
      if (kind !== 'bird') f.position.z += Math.sin(t * 1.3 + u.ph) * dt * 0.5;
      if (Math.abs(f.position.x) > Math.max(Math.abs(area[0]), Math.abs(area[1])) + 4) { f.position.x = -u.dir * (Math.abs(area[0]) + 3); }
    }
  });
  return flyers;
}

/** Crowd of instanced chibi spectators. Jumps and cheers with arena excitement. */
export class Crowd {
  constructor(arena, seats, { shirts = [0xff6b6b, 0x4ecdc4, 0xffe66d, 0x5a8dee, 0xf78fb3, 0x8ce99a, 0xffffff, 0xff9f43], skins = [0xf6cfae, 0xe0ac7e, 0xc98f62, 0xfbdcc4], hair = [0x1a1414, 0x2b1d14, 0x3a2a1a, 0x111111], dim = 1 } = {}) {
    this.seats = seats.slice(0, 400);
    const N = this.seats.length;
    this.N = N;
    const bodyGeo = new THREE.CylinderGeometry(0.15, 0.2, 0.36, 10); bodyGeo.translate(0, 0.18, 0);
    const headGeo = new THREE.SphereGeometry(0.19, 14, 10);
    const hairGeo = new THREE.SphereGeometry(0.2, 14, 8, 0, Math.PI * 2, 0, 1.4);
    const handGeo = new THREE.SphereGeometry(0.055, 8, 6);
    const mk = (geo, count) => {
      const m = new THREE.InstancedMesh(geo, toonMaterial(0xffffff, { rim: 0.5 }), count);
      m.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
      m.frustumCulled = false;
      arena.scene.add(m);
      return m;
    };
    this.body = mk(bodyGeo, N); this.head = mk(headGeo, N); this.hair = mk(hairGeo, N); this.hands = mk(handGeo, N * 2);
    const c = new THREE.Color();
    this.data = this.seats.map((s, i) => {
      c.set(shirts[i % shirts.length]).multiplyScalar(dim); this.body.setColorAt(i, c);
      const sk = skins[Math.floor(Math.random() * skins.length)];
      c.set(sk).multiplyScalar(dim); this.head.setColorAt(i, c);
      this.hands.setColorAt(i * 2, c); this.hands.setColorAt(i * 2 + 1, c);
      // some girls in tudung colours
      const tud = Math.random() < 0.35;
      c.set(tud ? shirts[(i + 3) % shirts.length] : hair[i % hair.length]).multiplyScalar(dim * (tud ? 0.8 : 1)); this.hair.setColorAt(i, c);
      return { ph: Math.random() * 10, rate: rnd(5, 8), lazy: Math.random(), yaw: Math.atan2(-s.x, -s.z) };
    });
    [this.body, this.head, this.hair, this.hands].forEach((m) => { if (m.instanceColor) m.instanceColor.needsUpdate = true; });
    this.count = N;
    this._m = new THREE.Matrix4(); this._q = new THREE.Quaternion(); this._p = new THREE.Vector3(); this._s = new THREE.Vector3(1, 1, 1); this._e = new THREE.Euler();
    arena.onUpdate((dt, t, ex) => this.update(t, ex));
  }
  setCount(n) {
    this.count = Math.min(this.N, n);
    this.body.count = this.head.count = this.hair.count = this.count;
    this.hands.count = this.count * 2;
  }
  update(t, ex) {
    const { _m: m, _q: q, _p: p, _s: s, _e: e } = this;
    for (let i = 0; i < this.count; i++) {
      const seat = this.seats[i], d = this.data[i];
      const idle = Math.max(0, Math.sin(t * 2 + d.ph)) * 0.03;
      const jumpAmt = Math.max(0, ex - d.lazy * 0.5);
      const jump = Math.max(0, Math.sin(t * d.rate + d.ph)) * 0.32 * Math.min(1, jumpAmt);
      const y = seat.y + idle + jump;
      e.set(0, d.yaw + Math.sin(t * 0.7 + d.ph) * 0.2, Math.sin(t * d.rate * 0.5 + d.ph) * 0.08 * Math.min(1, ex));
      q.setFromEuler(e);
      p.set(seat.x, y, seat.z); m.compose(p, q, s); this.body.setMatrixAt(i, m);
      p.set(seat.x, y + 0.52, seat.z); m.compose(p, q, s); this.head.setMatrixAt(i, m);
      p.set(seat.x, y + 0.55, seat.z); m.compose(p, q, s); this.hair.setMatrixAt(i, m);
      const up = Math.min(1, jumpAmt * 1.2) * (0.6 + 0.4 * Math.sin(t * d.rate + d.ph));
      const cy = Math.cos(d.yaw), sy = Math.sin(d.yaw);
      for (const side of [-1, 1]) {
        const hx = side * 0.22, hy = 0.2 + up * 0.55, hz = 0.05;
        p.set(seat.x + hx * cy + hz * sy, y + hy, seat.z - hx * sy + hz * cy);
        m.compose(p, q, s); this.hands.setMatrixAt(i * 2 + (side > 0 ? 1 : 0), m);
      }
    }
    this.body.instanceMatrix.needsUpdate = this.head.instanceMatrix.needsUpdate = this.hair.instanceMatrix.needsUpdate = this.hands.instanceMatrix.needsUpdate = true;
  }
}

/** Glow sprite helper. */
export function glowSprite(color, size, opacity = 1) {
  const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: radialTexture(), color, transparent: true, opacity, depthWrite: false, blending: THREE.AdditiveBlending }));
  s.scale.setScalar(size);
  return s;
}
