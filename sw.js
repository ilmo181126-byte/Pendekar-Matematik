// Service worker: network-first, so a new version on GitHub Pages shows up on the next load,
// with the cache as the offline fallback (one-device mode works with no internet).
// Firebase / Google traffic is never touched: only same-origin GET requests are handled.
const VERSION = 'pm-1.0.0';
const CACHE = 'pendekar-matematik-' + VERSION;

// Updated by tools/update-precache.py
const PRECACHE = [
  "./",
  "./index.html",
  "./assets/assets.json",
  "./assets/fonts/fredoka-latin.woff2",
  "./assets/icons/apple-touch-icon.png",
  "./assets/icons/icon-192.png",
  "./assets/icons/icon-512.png",
  "./assets/icons/maskable-512.png",
  "./css/base.css",
  "./css/hud.css",
  "./css/menus.css",
  "./js/arenas/common.js",
  "./js/arenas/index.js",
  "./js/arenas/kampung.js",
  "./js/arenas/malam.js",
  "./js/arenas/padang.js",
  "./js/assets.js",
  "./js/audio/engine.js",
  "./js/audio/music.js",
  "./js/audio/sfx.js",
  "./js/config.js",
  "./js/fighters/animator.js",
  "./js/fighters/builder.js",
  "./js/fighters/face.js",
  "./js/fighters/fighter.js",
  "./js/fighters/models.js",
  "./js/fighters/moves.js",
  "./js/fighters/portrait.js",
  "./js/fighters/poses.js",
  "./js/fighters/roster.js",
  "./js/fighters/secondary.js",
  "./js/game/actionQueue.js",
  "./js/game/clock.js",
  "./js/game/cpu.js",
  "./js/game/input.js",
  "./js/game/localGame.js",
  "./js/game/match.js",
  "./js/game/presenter.js",
  "./js/lang/bm.js",
  "./js/lang/en.js",
  "./js/lang/index.js",
  "./js/main.js",
  "./js/online/firebase-config.js",
  "./js/online/onlineGame.js",
  "./js/online/room.js",
  "./js/online/transport-firebase.js",
  "./js/online/transport-local.js",
  "./js/online/transport.js",
  "./js/questions/bahagi.js",
  "./js/questions/campur.js",
  "./js/questions/fstb.js",
  "./js/questions/gstk.js",
  "./js/questions/index.js",
  "./js/questions/options.js",
  "./js/questions/sifir.js",
  "./js/questions/tambahtolak.js",
  "./js/render/camera.js",
  "./js/render/postfx.js",
  "./js/render/renderer.js",
  "./js/render/textures.js",
  "./js/render/toon.js",
  "./js/render/world.js",
  "./js/settings.js",
  "./js/specials/common.js",
  "./js/specials/dragon.js",
  "./js/specials/index.js",
  "./js/specials/phantom.js",
  "./js/specials/thunder.js",
  "./js/specials/tornado.js",
  "./js/ui/announcer.js",
  "./js/ui/debug.js",
  "./js/ui/dom.js",
  "./js/ui/hud.js",
  "./js/ui/joystick.js",
  "./js/ui/menus.js",
  "./js/ui/panel.js",
  "./js/ui/qr.js",
  "./js/ui/transition.js",
  "./js/vfx/cutin.js",
  "./js/vfx/effects.js",
  "./js/vfx/lightning.js",
  "./js/vfx/meshfx.js",
  "./js/vfx/overlay.js",
  "./js/vfx/particles.js",
  "./js/vfx/trails.js",
  "./manifest.webmanifest",
  "./vendor/qrcode/qrcode.js",
  "./vendor/three/addons/loaders/GLTFLoader.js",
  "./vendor/three/addons/postprocessing/EffectComposer.js",
  "./vendor/three/addons/postprocessing/MaskPass.js",
  "./vendor/three/addons/postprocessing/OutputPass.js",
  "./vendor/three/addons/postprocessing/Pass.js",
  "./vendor/three/addons/postprocessing/RenderPass.js",
  "./vendor/three/addons/postprocessing/ShaderPass.js",
  "./vendor/three/addons/postprocessing/UnrealBloomPass.js",
  "./vendor/three/addons/shaders/CopyShader.js",
  "./vendor/three/addons/shaders/LuminosityHighPassShader.js",
  "./vendor/three/addons/shaders/OutputShader.js",
  "./vendor/three/addons/utils/BufferGeometryUtils.js",
  "./vendor/three/three.module.min.js"
];

self.addEventListener('install', (e) => {
  e.waitUntil((async () => {
    const cache = await caches.open(CACHE);
    // add one by one so a single missing file does not break the install
    await Promise.all(PRECACHE.map((url) => cache.add(new Request(url, { cache: 'reload' })).catch(() => {})));
    await self.skipWaiting();
  })());
});

self.addEventListener('activate', (e) => {
  e.waitUntil((async () => {
    const keys = await caches.keys();
    await Promise.all(keys.filter((k) => k.startsWith('pendekar-matematik-') && k !== CACHE).map((k) => caches.delete(k)));
    await self.clients.claim();
  })());
});

self.addEventListener('fetch', (e) => {
  const req = e.request;
  if (req.method !== 'GET') return;
  const url = new URL(req.url);
  if (url.origin !== self.location.origin) return; // Firebase, gstatic, googleapis: straight to the network
  e.respondWith((async () => {
    const cache = await caches.open(CACHE);
    try {
      const res = await fetch(req);
      if (res && res.ok && res.type === 'basic') cache.put(req, res.clone()).catch(() => {});
      return res;
    } catch (err) {
      const hit = await cache.match(req, { ignoreSearch: req.mode === 'navigate' });
      if (hit) return hit;
      if (req.mode === 'navigate') {
        const shell = await cache.match('./index.html');
        if (shell) return shell;
      }
      throw err;
    }
  })());
});
