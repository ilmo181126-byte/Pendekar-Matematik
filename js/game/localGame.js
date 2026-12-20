// One-device match: two panels on one screen (Player 2 can be the computer). Runs the Match rules locally.
import { CONFIG } from '../config.js';
import { Match } from './match.js';
import { QuestionStream } from '../questions/index.js';
import { CpuPlayer } from './cpu.js';
import { settings } from '../settings.js';

export class LocalGame {
  /** cfg: { names:[a,b], defs:[a,b], cpu:[false,bool], arena, topic, level } */
  constructor(app, cfg) {
    this.app = app; this.cfg = cfg;
    this.hud = app.hud;
    this.running = false; this.paused = false;
    this.now = 0;
  }

  async prepare() {
    const { app, cfg } = this;
    app.world.setArena(cfg.arena);
    await app.world.setFighters(cfg.defs[0], cfg.defs[1]);
    app.world.hideTurntable();
    app.world.showFighters(true);
    app.world.cam.setMode('side');
    this.hud.setup({
      online: false, names: cfg.names, defs: cfg.defs, cpu: cfg.cpu,
      onAnswer: (i, correct) => this.onAnswer(i, correct),
      onSpecial: (i) => this.onSpecial(i),
      nextQuestion: (i) => this.nextQuestion(i),
    });
    this.hud.handlers = { pause: () => this.pause(), timer: () => this.toggleTimer(), info: () => this.info() };
    this.hud.presenter.onFinished = (o) => this.finished(o);
    this.reset();
  }

  reset() {
    const { app, cfg } = this;
    app.world.fx.clear();
    app.overlay.clear();
    app.world.resetFighters();
    app.world.cam.setMode('side');
    this.hud.presenter.reset();
    this.hud.presenter.waitDuringSpecial = !settings.specialAttack;
    this.now = 0;
    this.match = new Match({ timerSec: settings.timer ? CONFIG.roundTimerSec : 0, now: 0 });
    this.streams = [new QuestionStream(cfg.topic, cfg.level), new QuestionStream(cfg.topic, cfg.level)];
    this.hud.panels.forEach((p) => p.reset());
    this.cpu = cfg.cpu[1] ? new CpuPlayer(cfg.level, this.hud.panels[1]) : null;
    this.hud.setTimer(settings.timer ? CONFIG.roundTimerSec * 1000 : null);
    this.running = false; this.over = false;
    app.music.setIntense(false);
  }

  async begin() {
    const { app } = this;
    this.hud.panels.forEach((p) => p.setHardLock(true, 'answering'));
    app.input.bindLocal(this.hud.panels[0], this.hud.panels[1]);
    await app.countdown();
    if (this.destroyed) return;
    this.hud.panels.forEach((p, i) => { p.setHardLock(false); this.nextQuestion(i); });
    this.running = true;
    app.gr.startAutoSample();
    app.music.start();
  }

  nextQuestion(i) {
    if (this.over || this.destroyed) return;
    this.hud.panels[i].showQuestion(this.streams[i].next());
  }

  onAnswer(i, correct) {
    if (!this.running || this.paused) return;
    this.apply(this.match.answer(i, correct, this.now));
    if (correct) this.app.vibrate(15);
  }
  onSpecial(i) {
    if (!this.running || this.paused) return;
    this.apply(this.match.special(i, this.now));
  }
  apply(outs) {
    for (const o of outs) {
      if (o.type === 'end') { this.over = true; this.running = false; }
      this.hud.presenter.handle(o);
    }
  }

  toggleTimer() {
    settings.timer = !settings.timer;
    this.hud.syncButtons();
    if (this.match && !this.match.over) {
      this.match.s.endsAt = settings.timer ? this.now + CONFIG.roundTimerSec * 1000 : 0;
      this.hud.setTimer(settings.timer ? CONFIG.roundTimerSec * 1000 : null);
    }
  }

  async info() {
    if (!this.paused) this.setPaused(true);
    await this.app.howTo();
    this.setPaused(false);
  }

  setPaused(p) {
    this.paused = p;
    this.app.clock.paused = p;
    if (p) this.app.music.stop(); else if (this.running) this.app.music.start();
  }

  async pause() {
    if (this.paused || this.over) return;
    this.setPaused(true);
    const choice = await this.app.pauseMenu(false);
    if (choice === 'restart') { this.setPaused(false); this.app.restartLocal(); return; }
    if (choice === 'menu') { this.setPaused(false); this.app.goTitle(); return; }
    this.setPaused(false);
  }

  update(realDt) {
    if (!this.running || this.paused) return;
    this.now += realDt * 1000;
    this.apply(this.match.tick(this.now));
    if (this.match.s.endsAt) this.hud.setTimer(this.match.timeLeft(this.now));
    if (this.cpu) this.cpu.update(realDt);
  }

  finished(o) {
    if (this.destroyed) return;
    this.app.music.stop();
    this.app.showResults({
      names: this.cfg.names, players: this.match.s.players.map((p) => ({ ...p })), winner: o.winner, online: false,
    });
  }

  destroy() {
    this.destroyed = true; this.running = false;
    this.app.input.disable();
    this.app.clock.paused = false;
    this.hud.presenter.reset();
  }
}
