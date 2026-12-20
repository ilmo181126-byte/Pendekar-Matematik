// In-match HUD: panels, announcer, presenter wiring, centre buttons, timer display, layout measurement,
// "ANDA" tag and the compact opponent bar used online.
// Modes: 'local' (two full panels), 'online' (own panel + opponent bar), 'screen' (big screen: both players'
// bars along the top, no questions) and 'controller' (a phone in a big-screen room: own panel, no 3D).
import * as THREE from 'three';
import { CONFIG } from '../config.js';
import { t } from '../lang/index.js';
import { settings, saveSettings } from '../settings.js';
import { PlayerPanel } from './panel.js';
import { Announcer } from './announcer.js';
import { Presenter } from '../game/presenter.js';
import { getPortrait } from '../fighters/portrait.js';
import { $ } from './dom.js';

export class Hud {
  constructor(app) {
    this.app = app;
    this.el = $('#hud');
    this.announcer = new Announcer([$('#ann-p1'), $('#ann-p2')]);
    this.timerEl = $('#round-timer');
    this.youTag = $('#you-tag');
    this.obar = $('#online-bar');
    this.sbars = $('#screen-bars');
    this.codeEl = $('#screen-code');
    this.mode = 'local';
    this.myIndex = -1;
    this.panels = [null, null];
    this.presenter = new Presenter({
      world: app.world, clock: app.clock, panels: this.panels, announcer: this.announcer,
      overlay: app.overlay, cutin: app.cutin, sfx: app.sfx, music: app.music, vibrate: (ms) => app.vibrate(ms),
    });
    this.handlers = {};
    $('#btn-music').addEventListener('click', () => { settings.music = !settings.music; saveSettings(); app.applyAudioSettings(); this.syncButtons(); });
    $('#btn-sound').addEventListener('click', () => { settings.sound = !settings.sound; saveSettings(); app.applyAudioSettings(); this.syncButtons(); });
    $('#btn-pause').addEventListener('click', () => this.handlers.pause && this.handlers.pause());
    $('#btn-timer').addEventListener('click', () => this.handlers.timer && this.handlers.timer());
    $('#info-btn').addEventListener('click', () => this.handlers.info && this.handlers.info());
    new ResizeObserver(() => this.measure()).observe($('#panels'));
    window.addEventListener('resize', () => this.measure());
  }

  /**
   * Set up panels. opts: { online, mode, myIndex, names, defs, code, cpu:[bool,bool], onAnswer, onSpecial, nextQuestion }
   */
  setup(opts) {
    this.online = !!opts.online;
    this.mode = opts.mode || (this.online ? 'online' : 'local');
    this.myIndex = this.online ? opts.myIndex : -1;
    this.code = opts.code || '';
    this.el.classList.toggle('online', this.online && this.mode !== 'screen');
    this.el.classList.toggle('screen', this.mode === 'screen');
    this.el.classList.toggle('controller', this.mode === 'controller');
    this.announcer.clear();
    for (let i = 0; i < 2; i++) {
      const el = $(i === 0 ? '#panel-p1' : '#panel-p2');
      el.className = '';
      this.panels[i] = null;
    }
    this.sbars.classList.toggle('hidden', this.mode !== 'screen');
    this.codeEl.classList.toggle('hidden', this.mode !== 'screen');
    if (this.mode === 'screen') {
      // big screen: both players' bars along the top; the questions are on their phones
      for (let i = 0; i < 2; i++) this.panels[i] = new OpponentBar($(i === 0 ? '#sbar-p1' : '#sbar-p2'), i, opts.defs[i], opts.names[i]);
      this.obar.classList.add('hidden');
      this.codeEl.textContent = `${t('roomCode')}: ${this.code}`;
    } else if (this.online) {
      // own panel is always in the #panel-p1 slot (full width); the opponent is the compact bar
      const me = opts.myIndex;
      const panel = new PlayerPanel($('#panel-p1'), me, { onAnswer: opts.onAnswer, onSpecial: opts.onSpecial, nextQuestion: opts.nextQuestion });
      panel.el.classList.toggle('p2', me === 1);
      panel.setFighter(opts.defs[me], opts.names[me], getPortrait(opts.defs[me].id));
      this.panels[me] = panel;
      const opp = 1 - me;
      this.panels[opp] = new OpponentBar(this.obar, opp, opts.defs[opp], opts.names[opp]);
      this.obar.classList.remove('hidden');
    } else {
      for (let i = 0; i < 2; i++) {
        const p = new PlayerPanel($(i === 0 ? '#panel-p1' : '#panel-p2'), i, { isCpu: opts.cpu?.[i], onAnswer: opts.onAnswer, onSpecial: opts.onSpecial, nextQuestion: opts.nextQuestion });
        p.setFighter(opts.defs[i], opts.names[i], getPortrait(opts.defs[i].id));
        this.panels[i] = p;
      }
      this.obar.classList.add('hidden');
    }
    $('#btn-pause').textContent = this.online ? '🚪' : '⏸';
    this.youTag.classList.toggle('hidden', this.mode !== 'online');
    this.youTag.textContent = t('you');
    this.presenter.reset();
    this.syncButtons();
  }

  show(v) {
    this.el.classList.toggle('hidden', !v);
    if (!v) { this.app.gr.viewOffsetBottom = 0; this.app.gr.viewOffsetTop = 0; document.documentElement.style.setProperty('--panel-h', '0px'); }
    else requestAnimationFrame(() => this.measure());
  }

  measure() {
    if (this.el.classList.contains('hidden')) return;
    if (this.mode === 'screen') {
      // the fight fills the screen below the two bars
      const top = Math.round(this.sbars.getBoundingClientRect().bottom);
      document.documentElement.style.setProperty('--panel-h', '0px');
      document.documentElement.style.setProperty('--bars-h', top + 'px');
      this.app.gr.viewOffsetBottom = 0;
      this.app.gr.viewOffsetTop = top + 6;
      return;
    }
    const h = $('#panels').getBoundingClientRect().height;
    document.documentElement.style.setProperty('--panel-h', h + 'px');
    this.app.gr.viewOffsetBottom = h;
    this.app.gr.viewOffsetTop = this.online ? 60 : 40;
  }

  syncButtons() {
    $('#btn-music').classList.toggle('off', !settings.music);
    $('#btn-sound').classList.toggle('off', !settings.sound);
    $('#btn-timer').classList.toggle('on', !!settings.timer);
    $('#btn-timer').textContent = settings.timer ? '⏱' : '∞';
  }

  refreshText() {
    this.panels.forEach((p) => p && p.refreshText && p.refreshText());
    this.youTag.textContent = t('you');
    if (this.mode === 'screen') this.codeEl.textContent = `${t('roomCode')}: ${this.code}`;
  }

  setTimer(ms) {
    if (!ms && ms !== 0) { this.timerEl.classList.add('hidden'); return; }
    this.timerEl.classList.remove('hidden');
    const s = Math.ceil(ms / 1000);
    this.timerEl.textContent = s;
    this.timerEl.classList.toggle('low', s <= 10);
  }

  update(realDt) {
    this.panels.forEach((p) => p && p.update(realDt));
    // "ANDA" tag above own fighter
    if (this.mode === 'online' && this.myIndex >= 0) {
      const f = this.app.world.fighters[this.myIndex];
      if (f) {
        const v = f.point('head', new THREE.Vector3()).add(new THREE.Vector3(0, 0.65, 0)).project(this.app.world.cam.camera);
        this.youTag.style.left = (v.x * 0.5 + 0.5) * window.innerWidth + 'px';
        this.youTag.style.top = (-v.y * 0.5 + 0.5) * window.innerHeight + 'px';
      }
    }
  }
}

/** Compact status bar: the opponent online, and both players on the big screen (implements the bits of
 *  PlayerPanel the presenter uses). */
class OpponentBar {
  constructor(el, index, def, name) {
    this.el = el; this.index = index; this.def = def;
    el.classList.toggle('opp-p1', index === 0);
    el.style.setProperty('--oc', def.color);
    el.querySelector('.ob-portrait').src = getPortrait(def.id);
    el.querySelector('.ob-name').textContent = name;
    this.hpFill = el.querySelector('.ob-hp .fill'); this.hpGhost = el.querySelector('.ob-hp .ghost');
    this.eFill = el.querySelector('.ob-energy .fill');
    this.hpText = el.querySelector('.ob-hptext');
    this.statusEl = el.querySelector('.ob-status');
    this.hp = CONFIG.maxHp; this.ghost = CONFIG.maxHp; this.status = 'answering'; this.energy = 0;
    this.setHp(CONFIG.maxHp); this.setStatus('answering');
    this.eFill.style.width = '0%';
  }
  setStats(p) {
    this.energy = p.energy;
    this.eFill.style.width = p.energy + '%';
    this.statusEl.textContent = this.statusText();
  }
  statusText() {
    if (this.status === 'special') return t('specialActive');
    if (this.status === 'defend') return t('locked');
    return this.energy >= 100 ? '⚡ 100%' : t('answering');
  }
  setHp(hp) {
    this.hp = hp;
    const pct = Math.max(0, hp / CONFIG.maxHp * 100);
    this.hpFill.style.width = pct + '%';
    this.hpFill.style.background = pct > 60 ? '#3ddc6a' : pct > 30 ? '#f5c400' : '#e8323a';
    this.hpText.textContent = Math.round(pct) + '%';
    this.delay = 0.45;
  }
  setStatus(s) { this.status = s; this.statusEl.textContent = this.statusText(); }
  reset() { this.setHp(CONFIG.maxHp); this.ghost = CONFIG.maxHp; this.energy = 0; this.eFill.style.width = '0%'; this.setStatus('answering'); }
  setHardLock(on, status) { this.setStatus(on && (status === 'special' || status === 'defend') ? status : 'answering'); }
  refreshText() { this.setStatus(this.status); }
  update(dt) {
    if (this.ghost > this.hp) {
      if (this.delay > 0) this.delay -= dt; else this.ghost = Math.max(this.hp, this.ghost - dt * 30);
    } else this.ghost = this.hp;
    this.hpGhost.style.width = this.ghost / CONFIG.maxHp * 100 + '%';
  }
}
