// Pure match rules. No DOM, no rendering: used directly in one-device mode and by the host (referee) online.
// Feed it answers/specials with timestamps, call tick(now); it returns "outcomes" the presenter animates.
import { CONFIG } from '../config.js';

export const BASIC_MOVES = ['depan', 'lurus', 'sabit', 'sapuan'];

const newPlayer = () => ({
  hp: CONFIG.maxHp, energy: 0, score: 0, correct: 0, wrong: 0, hits: 0,
  streak: 0, bestStreak: 0, specials: 0,
});

export class Match {
  /** @param {{timerSec:number, now:number}} opts timerSec 0 = no round timer */
  constructor({ timerSec = 0, now = 0 } = {}) {
    this.s = {
      players: [newPlayer(), newPlayer()],
      pending: [null, null],           // timestamp of a correct answer waiting for the clash window
      over: false, winner: null, reason: null,
      endsAt: timerSec > 0 ? now + timerSec * 1000 : 0,
      seq: 0,
    };
  }

  static fromJSON(json) {
    const m = new Match();
    const s = JSON.parse(JSON.stringify(json));
    // Firebase drops nulls inside arrays: normalise
    const pend = s.pending || {};
    s.pending = [pend[0] ?? null, pend[1] ?? null];
    s.players = [s.players[0], s.players[1]];
    s.over = !!s.over; s.winner = s.winner ?? null; s.reason = s.reason ?? null; s.endsAt = s.endsAt || 0;
    m.s = s;
    return m;
  }
  toJSON() { return JSON.parse(JSON.stringify(this.s)); }
  get over() { return this.s.over; }
  player(i) { return this.s.players[i]; }

  _out(o) { o.seq = ++this.s.seq; o.snap = this.s.players.map((p) => ({ ...p })); return o; }

  /** A player answered. Returns outcomes. */
  answer(i, correct, ts) {
    const s = this.s;
    if (s.over) return [];
    const p = s.players[i];
    const outs = [];
    if (!correct) {
      p.wrong++; p.streak = 0;
      outs.push(this._out({ type: 'wrong', p: i }));
      return outs;
    }
    const wasReady = p.energy >= 100;
    p.correct++; p.score += CONFIG.scorePerCorrect;
    p.energy = Math.min(100, p.energy + CONFIG.energyPerCorrect);
    p.streak++; p.bestStreak = Math.max(p.bestStreak, p.streak);
    outs.push(this._out({ type: 'correct', p: i }));
    if (!wasReady && p.energy >= 100) outs.push(this._out({ type: 'ready', p: i }));

    const o = 1 - i;
    if (s.pending[o] !== null && Math.abs(ts - s.pending[o]) <= CONFIG.clashWindowMs) {
      s.pending[o] = null; s.pending[i] = null;
      outs.push(this._out({ type: 'clash' }));
    } else if (s.pending[i] !== null) {
      // Already waiting: commit the older one first, then queue this one.
      outs.push(...this._commitAttack(i));
      if (!s.over) s.pending[i] = ts;
    } else {
      s.pending[i] = ts;
    }
    return outs;
  }

  /** A player used their special. */
  special(i, ts) {
    const s = this.s;
    if (s.over) return [];
    const p = s.players[i];
    if (p.energy < 100) return [];
    p.energy = 0; p.specials++;
    const o = s.players[1 - i];
    o.hp = Math.max(0, o.hp - CONFIG.specialDamage);
    p.hits++;
    const outs = [this._out({ type: 'special', p: i, damage: CONFIG.specialDamage, ko: o.hp <= 0 })];
    if (o.hp <= 0) outs.push(this._end(i, 'ko'));
    return outs;
  }

  _commitAttack(i) {
    const s = this.s;
    s.pending[i] = null;
    if (s.over) return [];
    const o = s.players[1 - i];
    o.hp = Math.max(0, o.hp - CONFIG.hitDamage);
    s.players[i].hits++;
    const move = BASIC_MOVES[Math.floor(Math.random() * BASIC_MOVES.length)];
    const outs = [this._out({ type: 'attack', p: i, move, damage: CONFIG.hitDamage, ko: o.hp <= 0 })];
    if (o.hp <= 0) outs.push(this._end(i, 'ko'));
    return outs;
  }

  _end(winner, reason) {
    const s = this.s;
    s.over = true; s.winner = winner; s.reason = reason;
    s.pending = [null, null];
    return this._out({ type: 'end', winner, reason });
  }

  /** Commit attacks whose clash window has passed; check the round timer. */
  tick(now) {
    const s = this.s;
    if (s.over) return [];
    const outs = [];
    for (let i = 0; i < 2; i++) {
      if (s.pending[i] !== null && now - s.pending[i] > CONFIG.clashWindowMs) outs.push(...this._commitAttack(i));
    }
    if (!s.over && s.endsAt && now >= s.endsAt) {
      const [a, b] = s.players;
      outs.push(this._end(a.hp === b.hp ? 'draw' : a.hp > b.hp ? 0 : 1, 'time'));
    }
    return outs;
  }

  /** Force an ending (debug KO, opponent left). */
  forceEnd(winner, reason) {
    if (this.s.over) return [];
    if (reason === 'ko') this.s.players[1 - winner].hp = 0;
    return [this._end(winner, reason)];
  }

  /** Debug helper. */
  fillEnergy(i) {
    if (this.s.over) return [];
    const was = this.s.players[i].energy >= 100;
    this.s.players[i].energy = 100;
    return was ? [] : [this._out({ type: 'ready', p: i })];
  }

  timeLeft(now) { return this.s.endsAt ? Math.max(0, this.s.endsAt - now) : 0; }
}
