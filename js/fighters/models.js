// Creates fighters, loading assets/models/<id>.glb when listed in assets/assets.json.
import { Fighter } from './fighter.js';
import { hasModel, modelUrl } from '../assets.js';

const glbCache = new Map();

async function loadGLB(id) {
  if (glbCache.has(id)) return glbCache.get(id);
  const { GLTFLoader } = await import('three/addons/loaders/GLTFLoader.js');
  const p = new GLTFLoader().loadAsync(modelUrl(id)).then((g) => g.scene).catch((e) => { console.warn('GLB load failed, using built-in model:', id, e); return null; });
  glbCache.set(id, p);
  return p;
}

export async function createFighter(def, ctx) {
  let glb = null;
  if (hasModel(def.id)) {
    const scene = await loadGLB(def.id);
    if (scene) glb = scene.clone(true);
  }
  return new Fighter(def, ctx, glb);
}
