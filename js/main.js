// Boot, game loop and screen switching.
import * as THREE from 'three';
import { CONFIG } from './config.js';
import { setLang, t, applyLang } from './lang/index.js';
import { settings, saveSettings } from './settings.js';
import { loadAssetManifest } from './assets.js';
import { GameRenderer } from './render/renderer.js';
import { World } from './render/world.js';
import { GameClock } from './game/clock.js';
import { Overlay } from './vfx/overlay.js';
import { CutIn } from './vfx/cutin.js';
import { Sfx } from './audio/sfx.js';
import { Music } from './audio/music.js';
import { unlockAudio } from './audio/engine.js';
import { KeyboardInput } from './game/input.js';
import { Hud } from './ui/hud.js';
import { Joystick } from './ui/joystick.js';
import { renderPortraits } from './fighters/portrait.js';
import { getFighterDef, ROSTER } from './fighters/roster.js';
import { getSpecial } from './specials/index.js';
import { LocalGame } from './game/localGame.js';
import { cloudTransition } from './ui/transition.js';
import { clearScreen, closeModals, setClickSound, modal, $ } from './ui/dom.js';
import * as Menus from './ui/menus.js';
import { Debug } from './ui/debug.js';

const params = new URLSearchParams(location.search);

class App {
  async boot() {
    const bar = $('#loading .ld-bar i');
    const step = (p) => { bar.style.width = p + '%'; };
    setLang(settings.lang);
    step(10);
    await loadAssetManifest();
    this.gr = new GameRenderer($('#game-canvas'));
    this.gr.setQuality(settings.quality);
    step(25);
    this.clock = new GameClock();
    this.world = new World(this.gr, this.clock);
    this.overlay = new Overlay($('#fx-layer'));
    this.cutin = new CutIn($('#cutin-layer'));
    this.sfx = new Sfx(); this.music = new Music();
    this.input = new KeyboardInput();
    this.hud = new Hud(this);
    new Joystick($('#joystick'), this.world.cam);
    setClickSound(() => this.sfx.play('click'));
    this.applyAudioSettings();
    // audio starts on the first tap
    const unlock = () => { unlockAudio(); if (this.wantMusic) this.music.start(); };
    window.addEventListener('pointerdown', unlock, { capture: true });
    window.addEventListener('keydown', unlock, { capture: true });
    // block pinch/double-tap zoom on iOS
    document.addEventListener('gesturestart', (e) => e.preventDefault());
    document.addEventListener('dblclick', (e) => e.preventDefault());
    document.addEventListener('contextmenu', (e) => { if (!e.target.closest('input')) e.preventDefault(); });

    step(40);
    renderPortraits(this.gr.renderer);
    step(65);
    this.world.setArena(settings.setup.arena);
    await this.world.setFighters(getFighterDef(settings.setup.p1.fighter), getFighterDef(settings.setup.p2.fighter));
    step(90);
    if (params.get('debug') === '1') this.debug = new Debug(this);
    this.last = performance.now();
    this.gr.renderer.setAnimationLoop(() => this.frame());
    // compile shaders before showing
    this.world.update(0.016); this.world.render();
    step(100);
    setTimeout(() => $('#loading').classList.add('done'), 150);
    setTimeout(() => $('#loading').remove(), 800);

    let remembered = null;
    try { remembered = sessionStorage.getItem('pm-room'); } catch (e) { /* ignore */ }
    const room = params.get('room') || remembered;
    if (room) this.openOnline(room.toUpperCase());
    else this.goTitle(true);
    this.registerSW();
  }

  frame() {
    const now = performance.now();
    const realDt = Math.min(0.05, (now - this.last) / 1000);
    this.last = now;
    this.world.update(realDt);
    this.game && this.game.update(realDt);
    this.hud.update(realDt);
    if (this.titlePose) this.titlePose(realDt);
    // a phone controller (big-screen room) keeps the animations running for timing but draws nothing
    if (!this.controllerView) this.world.render();
    this.gr.tickAuto(realDt);
    this.debug && this.debug.update(realDt);
  }

  // ---------- settings ----------
  setLanguage(code) {
    settings.lang = code; saveSettings(); setLang(code);
    applyLang();
    this.hud.refreshText();
  }
  applyAudioSettings() {
    this.sfx.setEnabled(settings.sound);
    this.music.setEnabled(settings.music);
    if (settings.music && this.wantMusic) this.music.start();
    this.hud && this.hud.syncButtons();
  }
  /** Phone controller in a big-screen room: no 3D (the projector shows the fight), big answer buttons. */
  setControllerView(on) {
    this.controllerView = !!on;
    document.body.classList.toggle('controller', !!on);
  }
  vibrate(ms) { if (settings.vibration && navigator.vibrate) { try { navigator.vibrate(ms); } catch (e) { /* unsupported */ } } }
  howTo() { return Menus.howToModal(); }
  pauseMenu(online) { return Menus.pauseModal(this, { online }); }

  // ---------- screens ----------
  async goTitle(first = false) {
    const go = async () => {
      this.endGame();
      closeModals();
      this.overlay.clear();
      this.hud.show(false);
      this.world.hideTurntable();
      this.world.setArena(settings.setup.arena);
      await this.world.setFighters(getFighterDef(settings.setup.p1.fighter), getFighterDef(settings.setup.p2.fighter));
      this.titleScene();
      Menus.titleScreen(this);
      this.refreshScreen = () => Menus.titleScreen(this);
      this.wantMusic = true; this.music.setIntense(false); this.music.start();
    };
    if (first) await go(); else await cloudTransition(go);
  }

  /** Fighters posing on the title screen. */
  titleScene() {
    const [a, b] = this.world.fighters;
    this.world.resetFighters();
    this.world.cam.setMode('title');
    this.world.cam.focus.set(0, CONFIG.camera.lookHeight, 0);
    a.anim.setBase('pose'); b.anim.setBase('pose');
    a.setFace('focus'); b.setFace('focus');
    let t = 0;
    this.titlePose = (dt) => {
      t += dt;
      if (t > 4) {
        t = 0;
        const f = Math.random() < 0.5 ? a : b;
        const moves = ['lurus', 'depan', 'sabit'];
        f.play(moves[Math.floor(Math.random() * moves.length)]).then(() => f.anim.setBase('pose'));
        this.world.arena.cheer(0.4);
      }
    };
  }

  openSetup(mode) {
    cloudTransition(async () => {
      this.titlePose = null;
      this.showSetupScene();
      Menus.setupScreen(this, mode);
      this.refreshScreen = () => Menus.setupScreen(this, mode);
    });
  }
  showSetupScene() {
    this.world.hideTurntable();
    this.world.showFighters(true);
    this.world.resetFighters();
    this.world.cam.setMode('title');
    this.world.setFighters(getFighterDef(settings.setup.p1.fighter), getFighterDef(settings.setup.p2.fighter));
  }
  previewArena(id) {
    cloudTransition(async () => {
      this.world.setArena(id);
      this.world.resetFighters();
    });
  }

  /** Character select on the 3D turntable. */
  async selectFighter(i, cur) {
    this.world.showFighters(false);
    this.world.cam.setMode('showroom');
    const id = await Menus.selectScreen(this, i, cur);
    this.world.hideTurntable();
    this.world.showFighters(true);
    this.world.cam.setMode('title');
    return id;
  }
  async turntable(id) {
    this.turnId = id;
    const f = await this.world.showTurntable(getFighterDef(id));
    f.setFace('neutral');
  }
  async previewSpecial() {
    // the preview keeps the showroom camera (no low-angle shots), only shakes
    const previewCam = (cam) => new Proxy(cam, { get: (o, k) => (k === 'setMode' || k === 'punchIn' ? () => {} : (typeof o[k] === 'function' ? o[k].bind(o) : o[k])) });
    const S = this.world.showroom;
    if (!S?.fighter || S.previewing) return;
    const f = S.fighter;
    S.previewing = true;
    const spec = getSpecial(f.def.special);
    // a special may pick its own start and target spot so the whole move stays in frame
    const px = spec.previewAt?.x ?? -0.9, tx = spec.previewAt?.target ?? 1.6;
    f.root.rotation.y = Math.PI / 2; f.dir = 1;
    f.root.position.x = px; f.homeX = px;
    const dummy = { root: new THREE.Object3D(), chestPoint: (o = new THREE.Vector3()) => o.set(tx, 0.85, 0), point: (n, o = new THREE.Vector3()) => o.set(tx, 0.85, 0), state: 'idle' };
    dummy.root.position.set(tx, 0, 0);
    try {
      await spec.play({
        attacker: f, defender: dummy, side: 0, fx: this.world.fx, clock: this.clock, cam: previewCam(this.world.cam), overlay: this.overlay, cutin: this.cutin, audio: this.sfx,
        preview: true, addTicker: (fn) => this.world.addTicker(fn), impact: () => Promise.resolve(), dimScene: () => {},
      });
    } catch (e) { console.error(e); }
    f.root.position.x = 0; f.homeX = 0; f.airY = 0;
    f.J.body.rotation.set(0, 0, 0); f.J.body.position.set(0, 0, 0);
    f.anim.setBase('guard');
    f.pose('guard', 0.2);
    S.previewing = false;
  }

  // ---------- local match ----------
  localConfig() {
    const s = settings.setup;
    const n1 = s.p1.name || t('player1');
    const n2 = s.p2.cpu ? t('computer') : (s.p2.name || t('player2'));
    return { names: [n1, n2], defs: [getFighterDef(s.p1.fighter), getFighterDef(s.p2.fighter)], cpu: [false, !!s.p2.cpu], arena: s.arena, topic: s.topic, level: s.level };
  }
  startLocal() {
    cloudTransition(async () => {
      this.endGame();
      this.titlePose = null;
      clearScreen();
      this.game = new LocalGame(this, this.localConfig());
      await this.game.prepare();
      this.hud.show(true);
    }).then(() => this.game && this.game.begin());
  }
  restartLocal() {
    const g = this.game;
    cloudTransition(async () => {
      closeModals(); clearScreen();
      this.overlay.clear();
      g.reset();
      this.hud.show(true);
    }).then(() => g.begin());
  }

  async countdown() {
    const steps = ['3', '2', '1'];
    for (const s of steps) {
      this.overlay.bigText(s, { kind: 'count', color: '#ffffff', color2: '#ffb020', dur: 900 });
      this.sfx.play('beep');
      await new Promise((r) => setTimeout(r, 800));
    }
    this.overlay.bigText(t('fight'), { kind: 'count', color: '#ffe14d', color2: '#ff3b3b', dur: 1000 });
    this.sfx.play('go');
    this.sfx.play('cheer');
    this.world.arena.cheer(1);
    await new Promise((r) => setTimeout(r, 450));
  }

  showResults(data) {
    this.resultsData = data;
    this.hud.show(false);
    const frame = () => {
      const card = document.querySelector('.results-card');
      this.gr.viewOffsetBottom = card ? card.getBoundingClientRect().height + 16 : 0;
      this.gr.viewOffsetTop = 0;
    };
    Menus.resultsScreen(this, data);
    requestAnimationFrame(frame);
    this.refreshScreen = () => { Menus.resultsScreen(this, data); requestAnimationFrame(frame); };
  }
  playAgain() {
    if (this.game && this.game.playAgain) return this.game.playAgain();
    this.restartLocal();
  }
  resultsMenu() {
    if (this.game && this.game.leave) return this.game.leave();
    this.goTitle();
  }

  endGame() {
    if (this.game) { this.game.destroy(); this.game = null; }
  }

  // ---------- online ----------
  async openOnline(code = null) {
    const { openOnlineMenu } = await import('./online/room.js');
    openOnlineMenu(this, code);
  }
  async hostCreate() {
    const { hostCreate } = await import('./online/room.js');
    hostCreate(this);
  }
  async screenCreate() {
    const { screenCreate } = await import('./online/room.js');
    screenCreate(this);
  }

  registerSW() {
    if (!('serviceWorker' in navigator) || location.protocol === 'file:') return;
    if (params.get('nosw') === '1') return;
    navigator.serviceWorker.register('sw.js').catch((e) => console.warn('SW registration failed', e));
  }
}

const app = new App();
window.__app = app;
app.boot().catch((e) => {
  console.error(e);
  const l = $('#loading');
  if (l) l.innerHTML = `<div class="ld-logo">Pendekar Matematik</div><p style="max-width:80vw;text-align:center">WebGL error: ${String(e.message || e)}</p>`;
});
