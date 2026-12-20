// The 3D world: current arena scene, the two fighters, effects, camera and the turntable used on menus.
import * as THREE from 'three';
import { CONFIG } from '../config.js';
import { CameraRig } from './camera.js';
import { Effects } from '../vfx/effects.js';
import { getArena } from '../arenas/index.js';
import { createFighter } from '../fighters/models.js';
import { toonMaterial } from './toon.js';
import { woodTexture } from './textures.js';

export class World {
  constructor(gr, clock) {
    this.gr = gr; this.clock = clock;
    this.cam = new CameraRig();
    this.fx = new Effects();
    this.fighters = [null, null];
    this.tickers = new Set();
    this.arena = null; this.arenaId = null;
    this.showroom = null;
    gr.onQualityChange((level, preset) => this.applyQuality(preset));
  }

  ctx() { return { clock: this.clock, fx: this.fx, onImpactSmall: () => this.cam.addShake(0.35) }; }

  addTicker(fn) { this.tickers.add(fn); return () => this.tickers.delete(fn); }

  setArena(id) {
    if (this.arenaId === id && this.arena) return;
    const old = this.arena;
    this.arena = getArena(id).build();
    this.arenaId = id;
    this.fx.clear();
    this.fx.attachTo(this.arena.scene);
    this.fighters.forEach((f) => f && f.addTo(this.arena.scene));
    if (this.showroom) this.arena.scene.add(this.showroom.group);
    if (old) disposeScene(old.scene);
    this.applyQuality(this.gr.preset);
  }

  applyQuality(p) {
    this.arena && this.arena.setQuality(p);
    this.fx.setQuality(p);
    this.fighters.forEach((f) => f && (f.setOutline(p.outline), f.setShadowMode(p.shadows)));
    if (this.showroom?.fighter) { this.showroom.fighter.setOutline(p.outline); this.showroom.fighter.setShadowMode(p.shadows); }
  }

  async setFighters(def1, def2) {
    const make = async (def, i) => {
      const cur = this.fighters[i];
      if (cur && cur.def.id === def.id) return cur;
      cur && cur.removeFrom();
      const f = await createFighter(def, this.ctx());
      return f;
    };
    const [a, b] = await Promise.all([make(def1, 0), make(def2, 1)]);
    this.fighters = [a, b];
    this.fighters.forEach((f) => { f.addTo(this.arena.scene); });
    this.resetFighters();
    this.applyQuality(this.gr.preset);
  }

  resetFighters() {
    const [a, b] = this.fighters;
    a && a.place(-CONFIG.fighterStartX, 1);
    b && b.place(CONFIG.fighterStartX, -1);
    this.fighters.forEach((f) => f && (f.root.visible = true, f.blob.visible = true));
  }

  showFighters(v) { this.fighters.forEach((f) => f && (f.root.visible = v, f.blob.visible = v)); }

  /** Turntable for character select. */
  async showTurntable(def) {
    if (!this.showroom) {
      const group = new THREE.Group();
      const disc = new THREE.Mesh(new THREE.CylinderGeometry(1.1, 1.2, 0.18, 40), toonMaterial(0xffffff, { map: woodTexture('#b07a48', 'disc') }));
      disc.position.y = 0.09; disc.receiveShadow = true; disc.castShadow = true;
      const rim = new THREE.Mesh(new THREE.TorusGeometry(1.15, 0.04, 8, 48), toonMaterial(0xffd23f));
      rim.rotation.x = Math.PI / 2; rim.position.y = 0.18;
      group.add(disc, rim);
      this.showroom = { group, disc, rim, fighter: null, cache: new Map(), spin: 0 };
      this.arena.scene.add(group);
    }
    const S = this.showroom;
    S.group.visible = true;
    this.arena.scene.add(S.group);
    if (S.fighter) S.fighter.removeFrom();
    let f = S.cache.get(def.id);
    if (!f) { f = await createFighter(def, this.ctx()); S.cache.set(def.id, f); }
    S.fighter = f;
    f.addTo(this.arena.scene);
    f.place(0, 1);
    f.root.position.y = 0.18;
    f.anim.setBase('guard');
    f.setFace('neutral');
    S.rim.material.color.set(def.color);
    this.applyQuality(this.gr.preset);
    return f;
  }
  hideTurntable() {
    const S = this.showroom;
    if (!S) return;
    S.group.visible = false;
    if (S.fighter) S.fighter.removeFrom();
    S.fighter = null;
  }

  update(realDt) {
    const dt = this.clock.step(realDt);
    this.arena && this.arena.update(dt || 0);
    for (const fn of [...this.tickers]) fn(dt);
    this.fighters.forEach((f) => f && f.root.parent && f.update(dt));
    const S = this.showroom;
    if (S && S.fighter && S.group.visible) {
      S.spin += realDt * 0.7;
      if (!S.previewing) { S.fighter.root.rotation.y = S.spin; S.disc.rotation.y = S.spin; }
      S.fighter.update(dt);
      S.fighter.root.position.y = 0.18 + S.fighter.airY;
    }
    // camera follows the fighters
    if (this.fighters[0] && this.fighters[1] && this.cam.mode !== 'showroom') {
      // a knocked-down fighter's body lies behind its feet, so include it in the frame
      const ext = (f) => { const x = f.root.position.x, h = f.state === 'down' ? x - f.dir * 1.15 : x; return [Math.min(x, h), Math.max(x, h)]; };
      const [a0, a1] = ext(this.fighters[0]), [b0, b1] = ext(this.fighters[1]);
      const lo = Math.min(a0, b0), hi = Math.max(a1, b1), mid = (lo + hi) / 2;
      this.cam.focus.x += (mid * 0.8 - this.cam.focus.x) * Math.min(1, realDt * 3);
      // the focus stays a little towards the centre; widen by that offset so both ends still fit
      this.cam.spanX = Math.max(3, hi - lo + Math.abs(mid) * 0.4);
    }
    this.fx.update(dt, this.cam.camera);
    this.cam.update(dt, realDt);
    return dt;
  }

  render() {
    if (!this.arena) return;
    const cam = this.cam.camera;
    this.gr.setupCamera(cam);
    // visible aspect (area not covered by panels) for framing
    const top = this.gr.viewOffsetTop, bottom = this.gr.viewOffsetBottom, H = this.gr.height;
    this.cam.view = { W: this.gr.width, fullH: H + Math.abs(bottom - top), visH: Math.max(1, H - bottom - top) };
    this.gr.render(this.arena.scene, cam);
  }
}

function disposeScene(scene) {
  scene.traverse((o) => {
    if (o.userData?.isOutline) return;
    if (o.geometry) o.geometry.dispose();
    if (o.material) [].concat(o.material).forEach((m) => { if (!m.map?.isCanvasTexture) m.dispose(); });
  });
}
