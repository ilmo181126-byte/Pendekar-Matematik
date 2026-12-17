// Optional asset overrides. GitHub Pages has no directory listing, so the game reads assets/assets.json
// to learn which optional files exist (this also avoids dozens of 404 requests).
//   { "models": ["aisyah"], "audio": ["punch", "music"] }
// → loads assets/models/aisyah.glb and assets/audio/punch.mp3 / music.mp3 instead of the built-in versions.
let manifest = { models: [], audio: [] };

export async function loadAssetManifest() {
  try {
    const res = await fetch('assets/assets.json', { cache: 'no-cache' });
    if (res.ok) {
      const j = await res.json();
      manifest = { models: j.models || [], audio: j.audio || [] };
    }
  } catch (e) { /* offline or missing: built-in assets only */ }
  return manifest;
}

export const hasModel = (id) => manifest.models.includes(id);
export const hasAudio = (name) => manifest.audio.includes(name);
export const modelUrl = (id) => `assets/models/${id}.glb`;
export const audioUrl = (name) => `assets/audio/${name}.mp3`;
