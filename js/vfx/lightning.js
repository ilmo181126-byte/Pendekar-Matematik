// Branching, flickering lightning bolts built as camera-facing quad strips (pooled).
import * as THREE from 'three';

const MAX_QUADS = 640;
const GLOW = 2.4; // drawn half-width = bolt width × GLOW: a thin white-hot core inside a soft blue halo

export class Lightning {
  constructor(root) {
    const g = new THREE.BufferGeometry();
    this.pos = new Float32Array(MAX_QUADS * 4 * 3);
    this.alpha = new Float32Array(MAX_QUADS * 4);
    const edge = new Float32Array(MAX_QUADS * 4); // -1 / +1 across the ribbon, for the soft profile
    const idx = [];
    for (let i = 0; i < MAX_QUADS; i++) {
      const a = i * 4; idx.push(a, a + 1, a + 2, a + 1, a + 3, a + 2);
      edge.set([-1, 1, -1, 1], a);
    }
    g.setIndex(idx);
    g.setAttribute('position', new THREE.BufferAttribute(this.pos, 3).setUsage(THREE.DynamicDrawUsage));
    g.setAttribute('alpha', new THREE.BufferAttribute(this.alpha, 1).setUsage(THREE.DynamicDrawUsage));
    g.setAttribute('edge', new THREE.BufferAttribute(edge, 1));
    g.setDrawRange(0, 0);
    this.material = new THREE.ShaderMaterial({
      uniforms: { uColor: { value: new THREE.Color(0.45, 0.7, 1.0) } },
      vertexShader: `attribute float alpha; attribute float edge; varying float vA; varying float vE;
        void main(){ vA = alpha; vE = edge; gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.0); }`,
      fragmentShader: `uniform vec3 uColor; varying float vA; varying float vE;
        void main(){
          float e = abs(vE);
          float core = smoothstep(0.3, 0.06, e);      // white-hot centre line
          float glow = pow(1.0 - e, 2.4);             // soft halo fading to nothing at the edges
          vec3 col = uColor * glow * 1.8 + vec3(1.0) * core * 2.6;
          gl_FragColor = vec4(col, vA * clamp(core + glow, 0.0, 1.0));
          #include <tonemapping_fragment>
          #include <colorspace_fragment>
        }`,
      transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide,
    });
    this.mesh = new THREE.Mesh(g, this.material);
    this.mesh.frustumCulled = false;
    this.mesh.renderOrder = 25;
    root.add(this.mesh);
    this.quads = 0;
    this.bolts = []; // {from,to,width,life,t,branches,seed}
    this._sides = [];
    this._t = new THREE.Vector3();
    this._camDir = new THREE.Vector3();
  }

  /** Add a bolt from a→b that flickers for `life` seconds. */
  bolt(from, to, { width = 0.09, life = 0.5, branches = 4, jag = 0.35, color } = {}) {
    if (color) this.material.uniforms.uColor.value.set(color);
    this.bolts.push({ from: from.clone(), to: to.clone(), width, life, t: 0, branches, jag, regen: 0, segs: null });
  }

  _path(a, b, jag, depth = 5) {
    let pts = [a.clone(), b.clone()];
    let off = a.distanceTo(b) * jag;
    for (let d = 0; d < depth; d++) {
      const out = [pts[0]];
      for (let i = 0; i < pts.length - 1; i++) {
        const m = pts[i].clone().lerp(pts[i + 1], 0.5);
        m.x += (Math.random() - 0.5) * off; m.y += (Math.random() - 0.5) * off * 0.4; m.z += (Math.random() - 0.5) * off * 0.5;
        out.push(m, pts[i + 1]);
      }
      pts = out; off *= 0.55;
    }
    return pts;
  }

  _build(b) {
    const segs = [];
    const main = this._path(b.from, b.to, b.jag);
    segs.push({ pts: main, w: b.width, a: 1 });
    for (let i = 0; i < b.branches; i++) {
      const k = 2 + Math.floor(Math.random() * (main.length - 6));
      const s = main[k];
      const dir = main[main.length - 1].clone().sub(b.from).normalize();
      const end = s.clone().add(new THREE.Vector3((Math.random() - 0.5) * 1.6, dir.y * (0.4 + Math.random() * 0.8), (Math.random() - 0.5) * 0.8));
      segs.push({ pts: this._path(s, end, 0.45, 3), w: b.width * 0.5, a: 0.7 });
    }
    b.segs = segs;
  }

  update(dt, camera) {
    this.quads = 0;
    const camDir = this._camDir;
    camera.getWorldDirection(camDir);
    for (let i = this.bolts.length - 1; i >= 0; i--) {
      const b = this.bolts[i];
      b.t += dt; b.regen -= dt;
      if (b.t > b.life) { this.bolts.splice(i, 1); continue; }
      if (b.regen <= 0 || !b.segs) { this._build(b); b.regen = 0.05 + Math.random() * 0.04; }
      const flick = (Math.random() < 0.25 ? 0.4 : 1) * (1 - b.t / b.life);
      for (const s of b.segs) this._strip(s.pts, s.w, s.a * flick, camDir);
    }
    this.mesh.geometry.setDrawRange(0, this.quads * 6);
    this.mesh.geometry.attributes.position.needsUpdate = true;
    this.mesh.geometry.attributes.alpha.needsUpdate = true;
  }

  /** One continuous camera-facing ribbon through pts: neighbouring quads share their edge, so no gaps or steps. */
  _strip(pts, w, a, camDir) {
    const n = pts.length, sides = this._sides, t = this._t;
    while (sides.length < n) sides.push(new THREE.Vector3());
    for (let i = 0; i < n; i++) {
      t.subVectors(pts[Math.min(i + 1, n - 1)], pts[Math.max(i - 1, 0)]);
      sides[i].crossVectors(t, camDir).normalize().multiplyScalar(w * GLOW * (1 - (i / n) * 0.55));
    }
    for (let i = 0; i < n - 1 && this.quads < MAX_QUADS; i++) {
      const p0 = pts[i], p1 = pts[i + 1], s0 = sides[i], s1 = sides[i + 1];
      const q = this.quads++, o = q * 12;
      this.pos.set([p0.x - s0.x, p0.y - s0.y, p0.z - s0.z, p0.x + s0.x, p0.y + s0.y, p0.z + s0.z,
        p1.x - s1.x, p1.y - s1.y, p1.z - s1.z, p1.x + s1.x, p1.y + s1.y, p1.z + s1.z], o);
      this.alpha.set([a, a, a, a], q * 4);
    }
  }

  clear() { this.bolts.length = 0; this.mesh.geometry.setDrawRange(0, 0); }
}
