// Online match sync. Each device makes its own questions, checks its own answers and sends events
// (answer / special / leave) with server timestamps. The host is the referee: it runs the Match rules,
// judges clashes by timestamp and writes the official outcomes + state. Both devices animate the same outcomes.
import { CONFIG } from '../config.js';
import { t } from '../lang/index.js';
import { Match } from '../game/match.js';
import { QuestionStream } from '../questions/index.js';
import { getFighterDef } from '../fighters/roster.js';
import { setResultsMsg } from '../ui/menus.js';
import { closeModals, clearScreen } from '../ui/dom.js';
import { cloudTransition } from '../ui/transition.js';

const KEYS = ['p1', 'p2'];

export class OnlineGame {
  constructor(app, session) {
    this.app = app; this.session = session; this.tr = session.tr;
    this.hud = app.hud;
    this.me = session.myIndex; this.isHost = session.isHost;
    this.round = 0; this.over = false; this.unsubs = [];
    this.lastSeq = 0;
  }

  get room() { return this.session.room; }
  path(p) { return this.session.path(p); }

  start() {
    cloudTransition(async () => {
      closeModals(); clearScreen();
      await this.prepare();
      this.hud.show(true);
    }).then(() => this.beginRound(this.room.match));
  }

  async prepare() {
    const { app } = this;
    const room = this.room;
    const P = room.players;
    this.names = [P.p1?.name || t('player1'), P.p2?.name || t('player2')];
    this.defs = [getFighterDef(P.p1?.fighter), getFighterDef(P.p2?.fighter)];
    app.titlePose = null;
    app.world.setArena(room.settings.arena);
    await app.world.setFighters(this.defs[0], this.defs[1]);
    app.world.hideTurntable();
    app.world.showFighters(true);
    app.world.resetFighters();
    app.world.cam.setMode('side');
    this.hud.setup({
      online: true, myIndex: this.me, names: this.names, defs: this.defs,
      onAnswer: (i, correct) => this.send({ type: 'answer', correct }),
      onSpecial: () => this.send({ type: 'special' }),
      nextQuestion: () => this.nextQuestion(),
    });
    this.hud.handlers = { pause: () => this.askLeave(), timer: () => {}, info: () => app.howTo() };
    this.hud.presenter.onFinished = (o) => this.finished(o);
    this.hud.syncButtons();
    document.getElementById('btn-timer').textContent = room.settings.timer ? '⏱' : '∞';
  }

  /** Start (or resume after a refresh) the round described by room.match. */
  async beginRound(m) {
    if (!m || this.destroyed) return;
    const { app } = this;
    this.round = m.round;
    this.over = false; this.finishedShown = false; this.waitingRematch = false;
    this.panel = this.hud.panels[this.me];
    this.stream = new QuestionStream(this.room.settings.topic, this.room.settings.level);
    this.unsubs.forEach((u) => u()); this.unsubs = [];
    app.world.fx.clear(); app.overlay.clear();
    this.hud.presenter.reset();
    this.hud.panels.forEach((p) => p && p.reset && p.reset());
    app.input.bindOnline(this.panel);
    const resuming = !!(m.state && m.state.seq > 0);
    if (!resuming) app.world.resetFighters();
    this.lastSeq = resuming ? m.state.seq : 0;
    if (resuming) this.applySnapshot(m.state);

    // official outcome stream (host writes, everyone plays)
    this.unsubs.push(this.tr.onChildAdded(this.path('match/outcomes'), (k, o) => this.onOutcome(o)));
    // host: referee
    if (this.isHost) {
      this.match = resuming ? Match.fromJSON(m.state) : null;
      this.processed = new Set();
      for (let i = 0; i < 2; i++) {
        this.unsubs.push(this.tr.onChildAdded(this.path('events/' + KEYS[i]), (k, ev) => this.onEvent(i, k, ev)));
      }
    }
    this.panel.setHardLock(true, 'answering');
    if (!resuming) {
      // synchronised countdown: both devices start at match.startAt (server time)
      const wait = Math.max(0, (m.startAt - 3200) - this.tr.serverNow());
      if (wait > 0) await new Promise((r) => setTimeout(r, Math.min(wait, 3000)));
      if (this.destroyed || this.round !== m.round) return;
      await app.countdown();
    }
    if (this.destroyed || this.round !== m.round) return;
    if (this.isHost && !this.match) {
      this.match = new Match({ timerSec: this.room.settings.timer ? CONFIG.roundTimerSec : 0, now: this.tr.serverNow() });
      await this.writeState([]);
    }
    if (this.over) return;
    this.running = true;
    this.panel.setHardLock(false);
    this.nextQuestion();
    app.gr.startAutoSample();
    app.music.start();
  }

  applySnapshot(state) {
    state.players.forEach((p, i) => {
      const pn = this.hud.panels[i];
      pn.setStats(p);
      pn.setHp(p.hp, true);
      this.hud.presenter.shownHp[i] = p.hp;
    });
    if (state.over) this.over = true;
  }

  nextQuestion() {
    if (this.over || this.destroyed || !this.running) return;
    this.panel.showQuestion(this.stream.next());
  }

  send(ev) {
    if (!this.running || this.over) return;
    this.tr.push(this.path('events/' + KEYS[this.me]), { ...ev, round: this.round, t: this.tr.serverTimestamp() }).catch((e) => console.warn(e));
    if (ev.type === 'answer' && ev.correct) this.app.vibrate(15);
  }

  // ---------- host referee ----------
  onEvent(i, key, ev) {
    if (!this.isHost || !ev || ev.round !== this.round || this.processed.has(key)) return;
    this.processed.add(key);
    if (!this.match) { this.queued = this.queued || []; this.queued.push([i, key, ev]); return; }
    let outs = [];
    const ts = typeof ev.t === 'number' ? ev.t : this.tr.serverNow();
    if (ev.type === 'answer') outs = this.match.answer(i, !!ev.correct, ts);
    else if (ev.type === 'special') outs = this.match.special(i, ts);
    else if (ev.type === 'leave') outs = this.match.forceEnd(1 - i, 'left');
    if (outs.length) this.writeState(outs);
  }

  async writeState(outs) {
    const upd = { 'match/state': this.match.toJSON() };
    for (const o of outs) upd['match/outcomes/' + String(o.seq).padStart(5, '0')] = { ...o, round: this.round };
    if (outs.some((o) => o.type === 'end')) upd.status = 'over';
    try { await this.tr.update(this.session.base, upd); } catch (e) { console.warn('state write failed', e); }
  }

  // ---------- everyone ----------
  onOutcome(o) {
    if (!o || o.round !== this.round || o.seq <= this.lastSeq) return;
    this.lastSeq = o.seq;
    if (o.type === 'end') { this.over = true; this.running = false; }
    this.hud.presenter.handle(o);
  }

  onRoom(room, prev) {
    if (this.destroyed) return;
    const m = room.match;
    // rematch: host starts a new round
    if (m && m.round > this.round && room.status === 'playing') {
      cloudTransition(async () => { closeModals(); clearScreen(); this.hud.show(true); this.app.world.cam.setMode('side'); }).then(() => this.beginRound(m));
      return;
    }
    if (m?.state?.endsAt) this.endsAt = m.state.endsAt;
    // host: both tapped "Main Lagi"
    if (this.isHost && room.status === 'over' && room.players?.p1?.rematch && room.players?.p2?.rematch && this.finishedShown) {
      this.session.hostStartMatch();
    }
    this.watchOpponent(room);
  }

  watchOpponent(room) {
    const opp = room.players?.[KEYS[1 - this.me]];
    const banner = document.getElementById('disconnect-banner');
    const away = !opp || opp.online === false;
    if (away && !this.over && this.running) {
      if (!this.awaySince) this.awaySince = performance.now();
    } else {
      this.awaySince = null;
      banner.classList.add('hidden');
    }
    if (this.finishedShown && away) setResultsMsg(t('oppLeft'));
  }

  update(realDt) {
    if (this.destroyed) return;
    // disconnect countdown (only while the round is live)
    if (this.awaySince && this.over) { this.awaySince = null; document.getElementById('disconnect-banner').classList.add('hidden'); }
    if (this.awaySince) {
      const left = CONFIG.disconnectGraceSec - (performance.now() - this.awaySince) / 1000;
      const banner = document.getElementById('disconnect-banner');
      banner.classList.remove('hidden');
      banner.textContent = t('oppDisconnected', Math.max(0, Math.ceil(left)));
      if (left <= 0) { this.awaySince = null; banner.classList.add('hidden'); this.opponentGone(); }
    }
    if (!this.running) return;
    if (this.isHost && this.match && !this.match.over) {
      if (this.queued) { const q = this.queued; this.queued = null; q.forEach(([i, k, ev]) => { this.processed.delete(k); this.onEvent(i, k, ev); }); }
      const now = this.tr.serverNow();
      const outs = this.match.tick(now - CONFIG.onlineGraceMs);
      // the round timer uses real server time
      if (!outs.length && this.match.s.endsAt && now >= this.match.s.endsAt) outs.push(...this.match.tick(now));
      if (outs.length) this.writeState(outs);
    }
    const endsAt = this.isHost ? this.match?.s.endsAt : this.endsAt;
    if (endsAt) this.hud.setTimer(Math.max(0, endsAt - this.tr.serverNow())); else this.hud.setTimer(null);
  }

  /** Opponent didn't come back within the grace period: the remaining player wins. */
  opponentGone() {
    if (this.over) return;
    if (this.isHost && this.match) { this.writeState(this.match.forceEnd(this.me, 'left')); return; }
    // the host is gone: nobody can write the official state, so finish locally
    const snap = this.hud.panels.map((p, i) => ({ hp: this.hud.presenter.shownHp[i] }));
    this.over = true; this.running = false;
    this.hud.presenter.handle({ type: 'end', winner: this.me, reason: 'left', snap: null, seq: this.lastSeq + 1 });
    this._snapFallback = snap;
  }

  async askLeave() {
    const v = await this.app.pauseMenu(true);
    if (v === 'leave') this.session.leave();
  }

  /** Called when this player leaves mid-match: the opponent wins. */
  async forfeit() {
    if (this.over) return;
    if (this.isHost && this.match) await this.writeState(this.match.forceEnd(1 - this.me, 'left'));
    else await this.tr.push(this.path('events/' + KEYS[this.me]), { type: 'leave', round: this.round, t: this.tr.serverTimestamp() });
  }

  finished(o) {
    if (this.destroyed) return;
    this.finishedShown = true;
    this.app.music.stop();
    const st = this.room?.match?.state;
    const players = st ? st.players.map((p) => ({ ...p })) : [0, 1].map(() => ({ score: 0, correct: 0, wrong: 0, bestStreak: 0, specials: 0 }));
    this.app.showResults({ names: this.names, players, winner: o.winner, online: true });
    const opp = this.room?.players?.[KEYS[1 - this.me]];
    if (!opp || opp.online === false) setResultsMsg(t('oppLeft'));
  }

  /** Results → "Main Lagi": ready for a rematch; the host starts it once both tapped. */
  async playAgain() {
    const opp = this.room?.players?.[KEYS[1 - this.me]];
    if (!opp || opp.online === false || opp.left) { setResultsMsg(t('oppLeft')); return; }
    setResultsMsg(t('rematchWait'));
    await this.tr.update(this.path('players/' + KEYS[this.me]), { rematch: true });
  }
  leave() { this.session.leave(); }

  /** Debug helpers (host only: the referee owns the rules). */
  debugFill(i) { if (this.isHost && this.match) this.writeState(this.match.fillEnergy(i)); }
  debugKo(w) { if (this.isHost && this.match) this.writeState(this.match.forceEnd(w, 'ko')); }

  destroy() {
    this.destroyed = true; this.running = false;
    this.unsubs.forEach((u) => u()); this.unsubs = [];
    this.app.input.disable();
    this.hud.presenter.reset();
    document.getElementById('disconnect-banner').classList.add('hidden');
  }
}
