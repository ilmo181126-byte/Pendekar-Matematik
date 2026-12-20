// Online match sync. Each device makes its own questions, checks its own answers and sends events
// (answer / special / leave) with server timestamps. The host is the referee: it runs the Match rules,
// judges clashes by timestamp and writes the official outcomes + state. Every device animates the same outcomes.
// In a big-screen room the referee is the screen: it shows the fight and no questions. The players' phones are
// controllers: they still play the outcomes (so locks and timing match the screen) but draw no 3D.
import { CONFIG } from '../config.js';
import { t } from '../lang/index.js';
import { Match } from '../game/match.js';
import { QuestionStream } from '../questions/index.js';
import { getFighterDef } from '../fighters/roster.js';
import { setResultsMsg } from '../ui/menus.js';
import { closeModals, clearScreen } from '../ui/dom.js';
import { cloudTransition } from '../ui/transition.js';

const KEYS = ['p1', 'p2'];
// the only sounds a phone controller plays from the match (the big screen plays the rest)
const CONTROLLER_SOUNDS = new Set(['click', 'beep', 'go']);

export class OnlineGame {
  constructor(app, session) {
    this.app = app; this.session = session; this.tr = session.tr;
    this.hud = app.hud;
    this.me = session.myIndex; this.isHost = session.isHost;
    this.screen = session.isScreen;          // big screen: referee + display, no seat (me = -1)
    this.controller = session.isController;  // phone in a big-screen room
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
    }).then(() => this.beginRound(this.room?.match));
  }

  async prepare() {
    const { app } = this;
    const room = this.room;
    if (!room || this.destroyed) return;
    const P = room.players || {};
    this.names = [P.p1?.name || t('player1'), P.p2?.name || t('player2')];
    this.defs = [getFighterDef(P.p1?.fighter), getFighterDef(P.p2?.fighter)];
    app.titlePose = null;
    app.setControllerView(this.controller);
    app.sfx.only = this.controller ? CONTROLLER_SOUNDS : null;
    app.world.setArena(room.settings.arena);
    await app.world.setFighters(this.defs[0], this.defs[1]);
    app.world.hideTurntable();
    app.world.showFighters(true);
    app.world.resetFighters();
    app.world.cam.setMode('side');
    this.hud.setup({
      online: true, mode: this.screen ? 'screen' : this.controller ? 'controller' : 'online',
      myIndex: this.me, names: this.names, defs: this.defs, code: this.session.code,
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
    this.panel = this.me >= 0 ? this.hud.panels[this.me] : null; // the big screen answers nothing
    this.stream = this.panel ? new QuestionStream(this.room.settings.topic, this.room.settings.level) : null;
    this.unsubs.forEach((u) => u()); this.unsubs = [];
    app.world.fx.clear(); app.overlay.clear();
    this.hud.presenter.reset();
    this.hud.presenter.waitDuringSpecial = !this.room.settings.specialAttack; // the room's rule, same on every device
    this.hud.panels.forEach((p) => p && p.reset && p.reset());
    if (this.panel) app.input.bindOnline(this.panel); else app.input.disable();
    // a phone is "not ready" again once its fight starts, so the big screen waits for a new "Ready" next time
    if (this.controller) this.tr.update(this.path('players/' + KEYS[this.me]), { ready: false }).catch((e) => console.warn(e));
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
      // the last event counted for each player: after a refresh the earlier ones are already in the state
      this.seen = resuming ? { ...(m.seen || {}) } : {};
      for (let i = 0; i < 2; i++) {
        this.unsubs.push(this.tr.onChildAdded(this.path('events/' + KEYS[i]), (k, ev) => this.onEvent(i, k, ev)));
      }
    }
    this.panel?.setHardLock(true, 'answering');
    if (!resuming) {
      // synchronised countdown: every device starts at match.startAt (server time)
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
    this.panel?.setHardLock(false);
    this.nextQuestion();
    if (!this.controller) { app.gr.startAutoSample(); app.music.start(); }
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
    if (!this.panel || this.over || this.destroyed || !this.running) return;
    this.panel.showQuestion(this.stream.next());
  }

  send(ev) {
    if (this.me < 0 || !this.running || this.over) return;
    this.tr.push(this.path('events/' + KEYS[this.me]), { ...ev, round: this.round, t: this.tr.serverTimestamp() }).catch((e) => console.warn(e));
    if (ev.type === 'answer' && ev.correct) this.app.vibrate(15);
  }

  // ---------- host referee ----------
  onEvent(i, key, ev) {
    if (!this.isHost || !ev || ev.round !== this.round || this.processed.has(key)) return;
    if (this.seen[KEYS[i]] && key <= this.seen[KEYS[i]]) return; // push keys sort by time
    this.processed.add(key);
    if (!this.match) { this.queued = this.queued || []; this.queued.push([i, key, ev]); return; }
    this.seen[KEYS[i]] = key;
    let outs = [];
    const ts = typeof ev.t === 'number' ? ev.t : this.tr.serverNow();
    if (ev.type === 'answer') outs = this.match.answer(i, !!ev.correct, ts);
    else if (ev.type === 'special') outs = this.match.special(i, ts);
    else if (ev.type === 'leave') outs = this.match.forceEnd(1 - i, 'left');
    if (outs.length) this.writeState(outs);
    else this.tr.update(this.session.base, { ['match/seen/' + KEYS[i]]: key }).catch((e) => console.warn(e));
  }

  async writeState(outs) {
    const upd = { 'match/state': this.match.toJSON(), 'match/seen': { ...this.seen } };
    for (const o of outs) upd['match/outcomes/o' + String(o.seq).padStart(5, '0')] = { ...o, round: this.round };
    if (outs.some((o) => o.type === 'end')) upd.status = 'over';
    try { await this.tr.update(this.session.base, upd); } catch (e) { console.warn('state write failed', e); }
  }

  // ---------- everyone ----------
  onOutcome(o) {
    if (!o || o.round !== this.round || o.seq <= this.lastSeq) return;
    this.lastSeq = o.seq;
    if (o.type === 'end') { this.over = true; this.running = false; }
    // a phone controller only sounds its own player's answers
    if (this.controller && o.p === this.me && (o.type === 'correct' || o.type === 'wrong' || o.type === 'ready')) this.app.sfx.play(o.type, { force: true });
    this.hud.presenter.handle(o);
  }

  onRoom(room, prev) {
    if (this.destroyed) return;
    const m = room.match;
    const big = this.session.screenRoom;
    // rematch: host starts a new round (a big-screen room makes a new game for each fight instead)
    if (!big && m && m.round > this.round && room.status === 'playing') {
      cloudTransition(async () => { closeModals(); clearScreen(); this.hud.show(true); this.app.world.cam.setMode('side'); }).then(() => this.beginRound(m));
      return;
    }
    if (m?.state?.endsAt) this.endsAt = m.state.endsAt;
    // host: both tapped "Main Lagi"
    if (!big && this.isHost && room.status === 'over' && room.players?.p1?.rematch === this.round && room.players?.p2?.rematch === this.round && this.finishedShown) {
      this.session.hostStartMatch();
    }
    this.watchAway(room);
  }

  /** Who are we waiting for? The opponent (or, on the big screen, either player); phones also watch the screen. */
  watchAway(room) {
    const gone = (p) => !p || p.online === false;
    let who = null;
    if (this.screen) who = KEYS.findIndex((k) => gone(room.players?.[k]));
    else {
      if (gone(room.players?.[KEYS[1 - this.me]])) who = 1 - this.me;
      if (this.controller && room.screenOnline === false) who = 'screen';
    }
    if (who === -1) who = null;
    if (who !== null && !this.over && this.running) {
      if (this.awayWho !== who || !this.awaySince) { this.awayWho = who; this.awaySince = performance.now(); }
    } else {
      this.awayWho = null; this.awaySince = null;
      document.getElementById('disconnect-banner').classList.add('hidden');
    }
    if (this.finishedShown && !this.screen && gone(room.players?.[KEYS[1 - this.me]])) setResultsMsg(t('oppLeft'));
  }

  update(realDt) {
    if (this.destroyed) return;
    // disconnect countdown (only while the round is live)
    const banner = document.getElementById('disconnect-banner');
    if (this.awaySince && this.over) { this.awaySince = null; banner.classList.add('hidden'); }
    if (this.awaySince) {
      const left = CONFIG.disconnectGraceSec - (performance.now() - this.awaySince) / 1000;
      const s = Math.max(0, Math.ceil(left));
      banner.classList.remove('hidden');
      banner.textContent = this.awayWho === 'screen' ? t('screenDisconnected')
        : this.screen ? t('playerDisconnected', this.names[this.awayWho], s) : t('oppDisconnected', s);
      // a phone controller waits: the big screen is the referee and ends the match
      if (left <= 0 && this.awayWho !== 'screen' && !this.controller) { const w = this.awayWho; this.awaySince = null; banner.classList.add('hidden'); this.awayGone(w); }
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

  /** Player i didn't come back within the grace period: the other player wins. */
  awayGone(i) {
    if (this.over) return;
    if (this.isHost && this.match) { this.writeState(this.match.forceEnd(1 - i, 'left')); return; }
    // the host is gone: nobody can write the official state, so finish locally
    this.over = true; this.running = false;
    this.hud.presenter.handle({ type: 'end', winner: this.me, reason: 'left', snap: null, seq: this.lastSeq + 1 });
  }

  async askLeave() {
    if (this.screen) { this.session.confirmClose(); return; }
    const v = await this.app.pauseMenu(true);
    if (v === 'leave') this.session.leave();
  }

  /** Called when this player leaves mid-match: the opponent wins. */
  async forfeit() {
    if (this.over || this.me < 0) return;
    if (this.isHost && this.match) await this.writeState(this.match.forceEnd(1 - this.me, 'left'));
    else await this.tr.push(this.path('events/' + KEYS[this.me]), { type: 'leave', round: this.round, t: this.tr.serverTimestamp() });
  }

  finished(o) {
    if (this.destroyed) return;
    this.finishedShown = true;
    this.app.music.stop();
    const st = this.room?.match?.state;
    const players = st ? st.players.map((p) => ({ ...p })) : [0, 1].map(() => ({ score: 0, correct: 0, wrong: 0, bestStreak: 0, specials: 0 }));
    this.app.showResults({ names: this.names, players, winner: o.winner, online: true, screen: this.screen, controller: this.controller, me: this.me });
    if (this.screen) { this.session.resultsShown(); return; }
    const opp = this.room?.players?.[KEYS[1 - this.me]];
    if (!opp || opp.online === false) setResultsMsg(t('oppLeft'));
  }

  /** Results → "Main Lagi". Normal room: ready for a rematch (the host starts it once both tapped).
   *  Big-screen room: the phone goes back to the lobby as ready; the screen moves on to its lobby. */
  async playAgain() {
    if (this.controller) return this.session.readyAgain();
    if (this.screen) return this.session.backToLobby();
    const opp = this.room?.players?.[KEYS[1 - this.me]];
    if (!opp || opp.online === false || opp.left) { setResultsMsg(t('oppLeft')); return; }
    setResultsMsg(t('rematchWait'));
    await this.tr.update(this.path('players/' + KEYS[this.me]), { rematch: this.round }); // "I want a rematch after this round"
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
    this.app.setControllerView(false);
    this.app.sfx.only = null;
    document.getElementById('disconnect-banner').classList.add('hidden');
  }
}
