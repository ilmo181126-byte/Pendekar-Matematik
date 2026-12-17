// WebGL renderer + quality presets (Auto / Tinggi / Sederhana / Rendah) + Auto FPS step-down.
import * as THREE from 'three';
import { CONFIG } from '../config.js';
import { PostFX } from './postfx.js';

export const QUALITY_ORDER = ['tinggi', 'sederhana', 'rendah'];

export class GameRenderer {
  constructor(canvas) {
    this.canvas = canvas;
    this.renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance', alpha: false });
    const r = this.renderer;
    r.toneMapping = THREE.ACESFilmicToneMapping;
    r.toneMappingExposure = 1.0;
    r.outputColorSpace = THREE.SRGBColorSpace;
    r.shadowMap.enabled = true;
    r.shadowMap.type = THREE.PCFSoftShadowMap;
    this.post = new PostFX(r);
    this.setting = 'auto';
    this.level = 'tinggi';
    this.preset = CONFIG.quality.tinggi;
    this.listeners = new Set();
    this.viewOffsetBottom = 0;   // pixels hidden by the bottom panels
    this.viewOffsetTop = 0;
    this.auto = { active: false, t: 0, frames: 0, warm: 0 };
    this.resize();
    window.addEventListener('resize', () => this.resize());
  }

  onQualityChange(fn) { this.listeners.add(fn); }

  /** setting: 'auto' | 'tinggi' | 'sederhana' | 'rendah' */
  setQuality(setting) {
    this.setting = setting;
    const level = setting === 'auto' ? (this._autoGuess()) : setting;
    this._applyLevel(level);
    this.startAutoSample();
  }

  _autoGuess() {
    // A sensible start: small/low-memory devices begin at Sederhana.
    const mem = navigator.deviceMemory || 4;
    const cores = navigator.hardwareConcurrency || 4;
    if (mem <= 2 || cores <= 2) return 'rendah';
    if (mem <= 4 && /Android/i.test(navigator.userAgent)) return 'sederhana';
    return 'tinggi';
  }

  _applyLevel(level) {
    this.level = level;
    this.preset = CONFIG.quality[level];
    const p = this.preset;
    const prevShadows = this.renderer.shadowMap.enabled;
    this.renderer.shadowMap.enabled = p.shadows;
    this.post.set(p.bloom, p.grade);
    this.resize();
    if (prevShadows !== p.shadows) this._needsMaterialUpdate = true;
    this.listeners.forEach((fn) => fn(level, p));
  }

  /** Auto mode: sample FPS for a few seconds and step down if below the target. */
  startAutoSample() {
    if (this.setting !== 'auto') { this.auto.active = false; return; }
    this.auto = { active: true, t: 0, frames: 0, warm: CONFIG.autoQuality.warmupSec };
  }

  tickAuto(realDt) {
    const a = this.auto;
    if (!a.active) return;
    if (document.hidden) return;
    if (a.warm > 0) { a.warm -= realDt; return; }
    a.t += realDt; a.frames++;
    if (a.t >= CONFIG.autoQuality.sampleSec) {
      const fps = a.frames / a.t;
      this.lastFps = fps;
      const idx = QUALITY_ORDER.indexOf(this.level);
      if (fps < CONFIG.autoQuality.minFps && idx < QUALITY_ORDER.length - 1) {
        console.info(`[quality] ${fps.toFixed(1)} FPS → stepping down to ${QUALITY_ORDER[idx + 1]}`);
        this._applyLevel(QUALITY_ORDER[idx + 1]);
        this.auto = { active: true, t: 0, frames: 0, warm: 1 };
      } else {
        a.active = false;
      }
    }
  }

  resize() {
    const w = window.innerWidth, h = window.innerHeight;
    const pr = Math.min(window.devicePixelRatio || 1, this.preset.pixelRatio, CONFIG.maxPixelRatio);
    this.renderer.setPixelRatio(pr);
    this.renderer.setSize(w, h, false);
    this.post.setPixelRatio(pr);
    this.post.setSize(w, h);
    this.width = w; this.height = h;
  }

  /** Apply view offset so the scene centres in the area not covered by panels. */
  setupCamera(camera) {
    const w = this.width, h = this.height;
    camera.aspect = w / h;
    const bottom = this.viewOffsetBottom, top = this.viewOffsetTop;
    if (bottom > 0 || top > 0) {
      // Render a sub-rect of a taller virtual image so the projection centre sits mid-way in the visible area.
      const fullH = h + Math.abs(bottom - top);
      const y = bottom > top ? bottom - top : 0;
      camera.setViewOffset(w, fullH, 0, y, w, h);
    } else {
      camera.clearViewOffset();
    }
    camera.updateProjectionMatrix();
  }

  render(scene, camera) {
    if (this._needsMaterialUpdate) {
      this._needsMaterialUpdate = false;
      scene.traverse((o) => { if (o.material) [].concat(o.material).forEach((m) => { m.needsUpdate = true; }); });
    }
    if (this.post.active) this.post.render(scene, camera);
    else this.renderer.render(scene, camera);
  }
}
