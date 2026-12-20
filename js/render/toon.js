// Toon materials: soft 3-step gradient, rim light, per-object hit-flash; inverted-hull outlines.
import * as THREE from 'three';

let gradientMap = null;
export function getGradientMap() {
  if (gradientMap) return gradientMap;
  // 3 soft steps (shadow, mid, lit)
  const data = new Uint8Array([90, 90, 90, 255, 170, 170, 170, 255, 255, 255, 255, 255]);
  gradientMap = new THREE.DataTexture(data, 3, 1, THREE.RGBAFormat);
  gradientMap.minFilter = gradientMap.magFilter = THREE.LinearFilter; // linear = soft edges between steps
  gradientMap.generateMipmaps = false;
  gradientMap.needsUpdate = true;
  return gradientMap;
}

const DEFAULT_RIM = new THREE.Color(0xfff2d8);
export const sharedRim = { color: { value: DEFAULT_RIM.clone() }, strength: { value: 0.55 } };
const ZERO_FLASH = { value: 0 };

/**
 * @param {number|string} color
 * @param {object} o { map, flash (uniform), rim (0..1), emissive, transparent, side }
 */
export function toonMaterial(color, o = {}) {
  const m = new THREE.MeshToonMaterial({
    color, gradientMap: getGradientMap(), map: o.map || null,
    emissive: o.emissive ?? 0x000000, transparent: !!o.transparent, side: o.side ?? THREE.FrontSide,
  });
  const flash = o.flash || ZERO_FLASH;
  // flash.charge: a fighter's electric-aura colour (bright rim + slight tint), black = off
  if (!flash.charge) flash.charge = { value: new THREE.Color(0, 0, 0) };
  const rimMul = o.rim ?? 1;
  m.userData.flash = flash;
  m.onBeforeCompile = (shader) => {
    shader.uniforms.uFlash = flash;
    shader.uniforms.uCharge = flash.charge;
    shader.uniforms.uRimColor = sharedRim.color;
    shader.uniforms.uRimStrength = { value: sharedRim.strength.value * rimMul };
    m.userData.rimUniform = shader.uniforms.uRimStrength;
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', '#include <common>\nuniform float uFlash;\nuniform vec3 uCharge;\nuniform vec3 uRimColor;\nuniform float uRimStrength;')
      .replace('#include <opaque_fragment>', `
        float rimF = 1.0 - max(dot(normalize(normal), normalize(vViewPosition)), 0.0);
        rimF = smoothstep(0.55, 0.95, rimF);
        outgoingLight += uRimColor * rimF * uRimStrength;
        outgoingLight += uCharge * (0.2 + rimF * 2.5);
        outgoingLight = mix(outgoingLight, vec3(1.6), uFlash);
        #include <opaque_fragment>`);
  };
  m.customProgramCacheKey = () => 'toonrim';
  return m;
}

// ---- Outline (inverted hull) ----
const outlineMats = new Map();
export function outlineMaterial(width = 0.02, color = 0x1a1020) {
  const key = width + ':' + color;
  if (outlineMats.has(key)) return outlineMats.get(key);
  const m = new THREE.MeshBasicMaterial({ color, side: THREE.BackSide });
  m.onBeforeCompile = (shader) => {
    shader.uniforms.uOutline = { value: width };
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', '#include <common>\nuniform float uOutline;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\ntransformed += normalize(normal) * uOutline;');
  };
  m.customProgramCacheKey = () => 'outline' + width;
  outlineMats.set(key, m);
  return m;
}

/** Add an outline shell to every mesh under `root` flagged with userData.outline !== false. */
export function addOutlines(root, width = 0.02) {
  const meshes = [];
  root.traverse((o) => { if (o.isMesh && o.userData.outline !== false && !o.userData.isOutline) meshes.push(o); });
  for (const mesh of meshes) {
    // compensate for non-uniform scale a little so outlines stay thin
    const s = Math.max(mesh.scale.x, mesh.scale.y, mesh.scale.z) || 1;
    const shell = new THREE.Mesh(mesh.geometry, outlineMaterial(+(width / s).toFixed(4)));
    shell.userData.isOutline = true;
    shell.castShadow = false; shell.receiveShadow = false;
    shell.raycast = () => {};
    mesh.add(shell);
  }
}

export function setOutlinesVisible(root, visible) {
  root.traverse((o) => { if (o.userData.isOutline) o.visible = visible; });
}
