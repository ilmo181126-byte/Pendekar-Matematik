// Renders round face portraits of each fighter from the 3D model (used in panels, cut-ins, select cards).
import * as THREE from 'three';
import { buildFighterModel } from './builder.js';
import { ROSTER } from './roster.js';

const cache = new Map();

export function getPortrait(id, kind = 'panel') { return cache.get(id + ':' + kind) || ''; }

/** Render every roster fighter once. Must be called after the renderer exists. */
export function renderPortraits(webgl) {
  const scene = new THREE.Scene();
  scene.add(new THREE.HemisphereLight(0xffffff, 0x8a7a9a, 1.6));
  const key = new THREE.DirectionalLight(0xffffff, 2.2); key.position.set(1.5, 2, 3); scene.add(key);
  const rim = new THREE.DirectionalLight(0xffe0b0, 1.5); rim.position.set(-2, 1, -2); scene.add(rim);
  const cam = new THREE.PerspectiveCamera(28, 1, 0.1, 20);
  const size = 256;
  const rt = new THREE.WebGLRenderTarget(size, size, { colorSpace: THREE.SRGBColorSpace, samples: 4 });
  const pixels = new Uint8Array(size * size * 4);
  const canvas = document.createElement('canvas'); canvas.width = canvas.height = size;
  const g = canvas.getContext('2d');
  const prevTarget = webgl.getRenderTarget();
  const prevClear = webgl.getClearColor(new THREE.Color()); const prevAlpha = webgl.getClearAlpha();

  for (const def of ROSTER) {
    for (const kind of ['panel', 'cutin']) {
      const m = buildFighterModel(def, { outline: true });
      m.face.set(kind === 'cutin' ? 'attack' : 'neutral');
      m.root.rotation.y = kind === 'cutin' ? 0.35 : 0.2;
      scene.add(m.root);
      m.root.updateMatrixWorld(true);
      const head = new THREE.Vector3();
      m.joints.headCenter.getWorldPosition(head);
      cam.position.set(head.x + 0.15, head.y + 0.05, head.z + 2.3);
      cam.lookAt(head.x, head.y - 0.06, head.z);
      webgl.setRenderTarget(rt);
      webgl.setClearColor(0x000000, 0);
      webgl.clear();
      webgl.render(scene, cam);
      webgl.readRenderTargetPixels(rt, 0, 0, size, size, pixels);
      const img = g.createImageData(size, size);
      for (let y = 0; y < size; y++) {
        const src = (size - 1 - y) * size * 4;
        img.data.set(pixels.subarray(src, src + size * 4), y * size * 4);
      }
      g.clearRect(0, 0, size, size);
      g.putImageData(img, 0, 0);
      cache.set(def.id + ':' + kind, canvas.toDataURL('image/png'));
      scene.remove(m.root);
      m.root.traverse((o) => { if (o.geometry && !o.userData.isOutline) o.geometry.dispose(); });
    }
  }
  webgl.setRenderTarget(prevTarget);
  webgl.setClearColor(prevClear, prevAlpha);
  rt.dispose();
}
