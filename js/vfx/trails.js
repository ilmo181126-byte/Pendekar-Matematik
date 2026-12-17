// Motion-trail ribbons: follow two points (e.g. foot tip and shin) and leave a fading additive band.
import * as THREE from 'three';

const SEG = 18;

class Ribbon {
  constructor() {
    const g = new THREE.BufferGeometry();
    this.pos = new Float32Array(SEG * 2 * 3);
    this.alpha = new Float32Array(SEG * 2);
    g.setAttribute('position', new THREE.BufferAttribute(this.pos, 3).setUsage(THREE.DynamicDrawUsage));
    g.setAttribute('alpha', new THREE.BufferAttribute(this.alpha, 1).setUsage(THREE.DynamicDrawUsage));
    const idx = [];
    for (let i = 0; i < SEG - 1; i++) { const a = i * 2; idx.push(a, a + 1, a + 2, a + 1, a + 3, a + 2); }
    g.setIndex(idx);
    this.material = new THREE.ShaderMaterial({
      uniforms: { uColor: { value: new THREE.Color(1, 1, 1) }, uOpacity: { value: 1 } },
      vertexShader: 'attribute float alpha; varying float vA; void main(){ vA = alpha; gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.0); }',
      fragmentShader: `uniform vec3 uColor; uniform float uOpacity; varying float vA;
        void main(){ gl_FragColor = vec4(uColor * (1.0 + vA), vA * uOpacity);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
        }`,
      transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide,
    });
    this.mesh = new THREE.Mesh(g, this.material);
    this.mesh.frustumCulled = false;
    this.mesh.renderOrder = 15;
    this.mesh.visible = false;
    this.points = []; // {a:Vector3, b:Vector3, age}
    this.active = false;
    this.emitting = false;
  }
  start(getA, getB, color, life = 0.22) {
    this.getA = getA; this.getB = getB; this.life = life;
    this.material.uniforms.uColor.value.set(color);
    this.points.length = 0;
    this.active = true; this.emitting = true; this.mesh.visible = true;
  }
  stop() { this.emitting = false; }
  update(dt) {
    if (!this.active) return;
    for (const p of this.points) p.age += dt;
    if (this.emitting) {
      this.points.unshift({ a: this.getA().clone(), b: this.getB().clone(), age: 0 });
      if (this.points.length > SEG) this.points.length = SEG;
    }
    while (this.points.length && this.points[this.points.length - 1].age > this.life) this.points.pop();
    if (!this.emitting && this.points.length < 2) { this.active = false; this.mesh.visible = false; return; }
    const n = this.points.length;
    for (let i = 0; i < SEG; i++) {
      const p = this.points[Math.min(i, n - 1)];
      const k = i < n ? 1 - p.age / this.life : 0;
      const taper = 1 - i / SEG;
      this.pos.set([p.a.x, p.a.y, p.a.z], i * 6);
      // b side lerps toward a as it tapers so the ribbon narrows
      this.pos.set([p.a.x + (p.b.x - p.a.x) * taper, p.a.y + (p.b.y - p.a.y) * taper, p.a.z + (p.b.z - p.a.z) * taper], i * 6 + 3);
      this.alpha[i * 2] = Math.max(0, k) * 0.9;
      this.alpha[i * 2 + 1] = Math.max(0, k) * 0.25;
    }
    this.mesh.geometry.attributes.position.needsUpdate = true;
    this.mesh.geometry.attributes.alpha.needsUpdate = true;
  }
}

export class Trails {
  constructor(root, count = 6) {
    this.ribbons = [];
    for (let i = 0; i < count; i++) { const r = new Ribbon(); root.add(r.mesh); this.ribbons.push(r); }
  }
  /** Returns a handle with stop(). */
  start(getA, getB, color = 0xffffff, life = 0.2) {
    const r = this.ribbons.find((x) => !x.active) || this.ribbons[0];
    r.start(getA, getB, color, life);
    return r;
  }
  update(dt) { this.ribbons.forEach((r) => r.update(dt)); }
  clear() { this.ribbons.forEach((r) => { r.active = false; r.emitting = false; r.mesh.visible = false; }); }
}
