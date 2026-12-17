// Branching, flickering lightning bolts built as camera-facing quad strips (pooled).
import * as THREE from 'three';

const MAX_QUADS = 260;

export class Lightning {
  constructor(root) {
    const g = new THREE.BufferGeometry();
    this.pos = new Float32Array(MAX_QUADS * 4 * 3);
    this.alpha = new Float32Array(MAX_QUADS * 4);
    const idx = [];
    for (let i = 0; i < MAX_QUADS; i++) { const a = i * 4; idx.push(a, a + 1, a + 2, a + 1, a + 3, a + 2); }
    g.setIndex(idx);
    g.setAttribute('position', new THREE.BufferAttribute(this.pos, 3).setUsage(THREE.DynamicDrawUsage));
    g.setAttribute('alpha', new THREE.BufferAttribute(this.alpha, 1).setUsage(THREE.DynamicDrawUsage));
    g.setDrawRange(0, 0);
    this.material = new THREE.ShaderMaterial({
      uniforms: { uColor: { value: new THREE.Color(0.75, 0.85, 1.0) } },
      vertexShader: 'attribute float alpha; varying float vA; void main(){ vA = alpha; gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.0); }',
      fragmentShader: `uniform vec3 uColor; varying float vA;
        void main(){ gl_FragColor = vec4(mix(uColor, vec3(1.0), vA) * 2.2, vA);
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
    const camDir = new THREE.Vector3();
    camera.getWorldDirection(camDir);
    for (let i = this.bolts.length - 1; i >= 0; i--) {
      const b = this.bolts[i];
      b.t += dt; b.regen -= dt;
      if (b.t > b.life) { this.bolts.splice(i, 1); continue; }
      if (b.regen <= 0 || !b.segs) { this._build(b); b.regen = 0.05 + Math.random() * 0.04; }
      const flick = (Math.random() < 0.25 ? 0.35 : 1) * (1 - b.t / b.life);
      for (const s of b.segs) this._strip(s.pts, s.w, s.a * flick, camDir);
    }
    this.mesh.geometry.setDrawRange(0, this.quads * 6);
    this.mesh.geometry.attributes.position.needsUpdate = true;
    this.mesh.geometry.attributes.alpha.needsUpdate = true;
  }

  _strip(pts, w, a, camDir) {
    const side = new THREE.Vector3();
    for (let i = 0; i < pts.length - 1 && this.quads < MAX_QUADS; i++) {
      const p0 = pts[i], p1 = pts[i + 1];
      side.subVectors(p1, p0).cross(camDir).normalize().multiplyScalar(w * (1 - (i / pts.length) * 0.5));
      const q = this.quads++, o = q * 12;
      this.pos.set([p0.x - side.x, p0.y - side.y, p0.z - side.z, p0.x + side.x, p0.y + side.y, p0.z + side.z,
        p1.x - side.x, p1.y - side.y, p1.z - side.z, p1.x + side.x, p1.y + side.y, p1.z + side.z], o);
      this.alpha.set([a, a, a, a], q * 4);
    }
  }

  clear() { this.bolts.length = 0; this.mesh.geometry.setDrawRange(0, 0); }
}
