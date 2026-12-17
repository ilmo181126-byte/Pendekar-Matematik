// Instanced, pooled billboard particles. Two systems: additive (sparks, fire, glow) and alpha (dust, smoke, leaves, confetti).
// Shapes come from a small canvas atlas: 0 soft dot, 1 star spark, 2 smoke puff, 3 leaf, 4 square (confetti), 5 streak.
import * as THREE from 'three';
import { makeCanvas } from '../render/textures.js';

let atlas = null;
function getAtlas() {
  if (atlas) return atlas;
  const S = 128, c = makeCanvas(S * 3, S * 2), g = c.getContext('2d');
  const cell = (i) => [(i % 3) * S, Math.floor(i / 3) * S];
  // 0 soft dot
  let [x, y] = cell(0);
  let grd = g.createRadialGradient(x + S / 2, y + S / 2, 0, x + S / 2, y + S / 2, S / 2);
  grd.addColorStop(0, 'rgba(255,255,255,1)'); grd.addColorStop(0.35, 'rgba(255,255,255,0.6)'); grd.addColorStop(1, 'rgba(255,255,255,0)');
  g.fillStyle = grd; g.fillRect(x, y, S, S);
  // 1 star spark
  [x, y] = cell(1);
  g.save(); g.translate(x + S / 2, y + S / 2);
  grd = g.createRadialGradient(0, 0, 0, 0, 0, S / 2);
  grd.addColorStop(0, 'rgba(255,255,255,1)'); grd.addColorStop(1, 'rgba(255,255,255,0)');
  g.fillStyle = grd;
  for (let k = 0; k < 4; k++) { g.rotate(Math.PI / 4); g.beginPath(); g.ellipse(0, 0, S / 2, S / 16, 0, 0, Math.PI * 2); g.fill(); }
  g.beginPath(); g.arc(0, 0, S / 8, 0, Math.PI * 2); g.fill();
  g.restore();
  // 2 smoke puff
  [x, y] = cell(2);
  for (let k = 0; k < 7; k++) {
    const px = x + S / 2 + (Math.random() - 0.5) * S * 0.35, py = y + S / 2 + (Math.random() - 0.5) * S * 0.35, r = S * (0.18 + Math.random() * 0.14);
    grd = g.createRadialGradient(px, py, 0, px, py, r);
    grd.addColorStop(0, 'rgba(255,255,255,0.55)'); grd.addColorStop(1, 'rgba(255,255,255,0)');
    g.fillStyle = grd; g.beginPath(); g.arc(px, py, r, 0, Math.PI * 2); g.fill();
  }
  // 3 leaf
  [x, y] = cell(3);
  g.save(); g.translate(x + S / 2, y + S / 2);
  g.fillStyle = 'white';
  g.beginPath(); g.moveTo(0, -S * 0.42); g.quadraticCurveTo(S * 0.32, 0, 0, S * 0.42); g.quadraticCurveTo(-S * 0.32, 0, 0, -S * 0.42); g.fill();
  g.strokeStyle = 'rgba(0,0,0,0.25)'; g.lineWidth = 3; g.beginPath(); g.moveTo(0, -S * 0.4); g.lineTo(0, S * 0.4); g.stroke();
  g.restore();
  // 4 square
  [x, y] = cell(4);
  g.fillStyle = 'white'; g.fillRect(x + S * 0.2, y + S * 0.3, S * 0.6, S * 0.4);
  // 5 streak (long thin glow)
  [x, y] = cell(5);
  grd = g.createLinearGradient(x, 0, x + S, 0);
  grd.addColorStop(0, 'rgba(255,255,255,0)'); grd.addColorStop(0.5, 'rgba(255,255,255,1)'); grd.addColorStop(1, 'rgba(255,255,255,0)');
  g.fillStyle = grd;
  g.beginPath(); g.ellipse(x + S / 2, y + S / 2, S / 2, S / 10, 0, 0, Math.PI * 2); g.fill();
  atlas = new THREE.CanvasTexture(c);
  return atlas;
}

const VERT = `
  attribute vec3 iPos; attribute vec4 iColor; attribute vec4 iSize; // w, h, rot, shape
  varying vec2 vUv; varying vec4 vColor;
  void main(){
    float shape = iSize.w;
    vec2 cell = vec2(mod(shape, 3.0), floor(shape / 3.0));
    vUv = (uv + cell) / vec2(3.0, 2.0);
    vUv.y = 1.0 - ((1.0 - uv.y) + cell.y) / 2.0;
    vColor = iColor;
    vec4 mv = modelViewMatrix * vec4(iPos, 1.0);
    float c = cos(iSize.z), s = sin(iSize.z);
    vec2 p = position.xy * iSize.xy;
    mv.xy += vec2(p.x * c - p.y * s, p.x * s + p.y * c);
    gl_Position = projectionMatrix * mv;
  }`;
const FRAG = `
  uniform sampler2D map; uniform float uBoost;
  varying vec2 vUv; varying vec4 vColor;
  void main(){
    vec4 t = texture2D(map, vUv);
    gl_FragColor = vec4(vColor.rgb * uBoost, t.a * vColor.a);
    if (gl_FragColor.a < 0.003) discard;
    #include <tonemapping_fragment>
    #include <colorspace_fragment>
  }`;

const _c0 = new THREE.Color(), _c1 = new THREE.Color();

export class ParticleSystem {
  constructor(max, additive) {
    this.max = max;
    this.count = 0;
    this.scale = 1;  // quality multiplier for spawn counts
    const g = new THREE.InstancedBufferGeometry();
    const quad = new THREE.PlaneGeometry(1, 1);
    g.index = quad.index;
    g.setAttribute('position', quad.getAttribute('position'));
    g.setAttribute('uv', quad.getAttribute('uv'));
    this.aPos = new THREE.InstancedBufferAttribute(new Float32Array(max * 3), 3).setUsage(THREE.DynamicDrawUsage);
    this.aCol = new THREE.InstancedBufferAttribute(new Float32Array(max * 4), 4).setUsage(THREE.DynamicDrawUsage);
    this.aSize = new THREE.InstancedBufferAttribute(new Float32Array(max * 4), 4).setUsage(THREE.DynamicDrawUsage);
    g.setAttribute('iPos', this.aPos); g.setAttribute('iColor', this.aCol); g.setAttribute('iSize', this.aSize);
    g.instanceCount = 0;
    this.geometry = g;
    this.material = new THREE.ShaderMaterial({
      uniforms: { map: { value: getAtlas() }, uBoost: { value: additive ? 1.6 : 1.0 } },
      vertexShader: VERT, fragmentShader: FRAG,
      transparent: true, depthWrite: false,
      blending: additive ? THREE.AdditiveBlending : THREE.NormalBlending,
    });
    this.mesh = new THREE.Mesh(g, this.material);
    this.mesh.frustumCulled = false;
    this.mesh.renderOrder = additive ? 20 : 10;
    // CPU state (struct of arrays)
    const F = (n) => new Float32Array(max * n);
    this.p = F(3); this.v = F(3); this.life = F(1); this.maxLife = F(1);
    this.size = F(2); this.aspect = F(1); this.rot = F(2); this.col0 = F(4); this.col1 = F(4);
    this.phys = F(3); // gravity, drag, shape
    this.flags = new Uint8Array(max); // 1 = align to velocity
  }

  /**
   * Emit one particle.
   * o: { pos, vel, life, size:[start,end], color, color2, alpha:[start,end], gravity, drag, shape, aspect, spin, align }
   */
  emit(o) {
    if (this.count >= this.max) return;
    const i = this.count++;
    const i3 = i * 3, i4 = i * 4, i2 = i * 2;
    this.p[i3] = o.pos.x; this.p[i3 + 1] = o.pos.y; this.p[i3 + 2] = o.pos.z;
    const v = o.vel || { x: 0, y: 0, z: 0 };
    this.v[i3] = v.x; this.v[i3 + 1] = v.y; this.v[i3 + 2] = v.z;
    this.life[i] = 0; this.maxLife[i] = o.life ?? 1;
    const sz = o.size ?? [0.2, 0];
    this.size[i2] = sz[0]; this.size[i2 + 1] = sz[1];
    this.aspect[i] = o.aspect ?? 1;
    this.rot[i2] = o.rot ?? Math.random() * Math.PI * 2; this.rot[i2 + 1] = o.spin ?? 0;
    _c0.set(o.color ?? 0xffffff); _c1.set(o.color2 ?? o.color ?? 0xffffff);
    const a = o.alpha ?? [1, 0];
    this.col0[i4] = _c0.r; this.col0[i4 + 1] = _c0.g; this.col0[i4 + 2] = _c0.b; this.col0[i4 + 3] = a[0];
    this.col1[i4] = _c1.r; this.col1[i4 + 1] = _c1.g; this.col1[i4 + 2] = _c1.b; this.col1[i4 + 3] = a[1];
    this.phys[i3] = o.gravity ?? 0; this.phys[i3 + 1] = o.drag ?? 0; this.phys[i3 + 2] = o.shape ?? 0;
    this.flags[i] = o.align ? 1 : 0;
  }

  _kill(i) {
    const j = --this.count;
    if (i === j) return;
    const cp = (arr, n) => { for (let k = 0; k < n; k++) arr[i * n + k] = arr[j * n + k]; };
    cp(this.p, 3); cp(this.v, 3); cp(this.life, 1); cp(this.maxLife, 1); cp(this.size, 2); cp(this.aspect, 1);
    cp(this.rot, 2); cp(this.col0, 4); cp(this.col1, 4); cp(this.phys, 3);
    this.flags[i] = this.flags[j];
  }

  clear() { this.count = 0; this.geometry.instanceCount = 0; }

  update(dt) {
    const P = this.p, V = this.v;
    for (let i = this.count - 1; i >= 0; i--) {
      this.life[i] += dt;
      if (this.life[i] >= this.maxLife[i]) { this._kill(i); continue; }
      const i3 = i * 3;
      const drag = Math.max(0, 1 - this.phys[i3 + 1] * dt);
      V[i3] *= drag; V[i3 + 1] = V[i3 + 1] * drag - this.phys[i3] * dt; V[i3 + 2] *= drag;
      P[i3] += V[i3] * dt; P[i3 + 1] += V[i3 + 1] * dt; P[i3 + 2] += V[i3 + 2] * dt;
      this.rot[i * 2] += this.rot[i * 2 + 1] * dt;
    }
    const pos = this.aPos.array, col = this.aCol.array, siz = this.aSize.array;
    for (let i = 0; i < this.count; i++) {
      const t = this.life[i] / this.maxLife[i];
      const i3 = i * 3, i4 = i * 4, i2 = i * 2;
      pos[i3] = P[i3]; pos[i3 + 1] = P[i3 + 1]; pos[i3 + 2] = P[i3 + 2];
      for (let k = 0; k < 4; k++) col[i4 + k] = this.col0[i4 + k] + (this.col1[i4 + k] - this.col0[i4 + k]) * t;
      // fade-in in first 8%
      if (t < 0.08) col[i4 + 3] *= t / 0.08;
      const s = this.size[i2] + (this.size[i2 + 1] - this.size[i2]) * t;
      let rot = this.rot[i2], asp = this.aspect[i];
      if (this.flags[i]) { rot = Math.atan2(V[i3 + 1], V[i3]); }
      siz[i4] = s * asp; siz[i4 + 1] = s; siz[i4 + 2] = rot; siz[i4 + 3] = this.phys[i3 + 2];
    }
    this.geometry.instanceCount = this.count;
    this.aPos.needsUpdate = this.aCol.needsUpdate = this.aSize.needsUpdate = true;
    if (this.count) {
      this.aPos.addUpdateRange(0, this.count * 3);
      this.aCol.addUpdateRange(0, this.count * 4);
      this.aSize.addUpdateRange(0, this.count * 4);
    }
  }
}
