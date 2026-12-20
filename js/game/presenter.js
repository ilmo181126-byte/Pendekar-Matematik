// Turns match outcomes into animation: dashes, moves, hit-stop, effects, clashes, specials, KO.
// Used identically by one-device mode and both online devices (which play the host's outcome stream).
import * as THREE from 'three';
import { CONFIG } from '../config.js';
import { t } from '../lang/index.js';
import { ActionQueue } from './actionQueue.js';
import { MOVES } from '../fighters/moves.js';
import { getSpecial } from '../specials/index.js';
import { getPortrait } from '../fighters/portrait.js';

const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);

export class Presenter {
  /**
   * @param s services { world, clock, panels:[p1,p2], announcer, overlay, cutin, sfx, music, vibrate(ms), settings }
   */
  constructor(s) {
    this.s = s;
    this.queue = new ActionQueue();
    this.shownHp = [CONFIG.maxHp, CONFIG.maxHp];
    this.onFinished = null;  // (endOutcome) => void
    this.ended = false;
    this.specialsLeft = 0;   // specials handed in but not finished playing (both players wait meanwhile)
    this.waitDuringSpecial = true; // false: only the player using a special waits (setting "attack during specials")
  }

  reset() {
    this.queue.clear();
    this.s.clock.cancelWaits();
    this.s.clock.scale = 1;
    this.shownHp = [CONFIG.maxHp, CONFIG.maxHp];
    this.ended = false; this.koPromise = null;
    this.specialsLeft = 0;
    this.s.overlay.dim(false);
  }

  get F() { return this.s.world.fighters; }
  pan(p) { return p === 0 ? -0.45 : 0.45; }

  /** Feed one outcome from the match engine (or the online state). */
  handle(o) {
    const { panels, announcer, sfx } = this.s;
    if (o.snap) o.snap.forEach((p, i) => panels[i] && panels[i].setStats(p));
    switch (o.type) {
      case 'correct': {
        announcer.say(o.p, t('correct'), { kind: 'good' });
        sfx.play('correct', { pan: this.pan(o.p) });
        const f = this.F[o.p];
        if (f && !this.queue.busy && f.state === 'idle') {
          f.anim.squash(1.1, 0.9);
          this.s.world.fx.glowDots(f.chestPoint(), { count: 8, color: f.def.color2, size: 0.15, speed: 1.5, spread: 0.4, gravity: -2 });
        }
        break;
      }
      case 'wrong': {
        announcer.say(o.p, t('wrong'), { kind: 'bad' });
        sfx.play('wrong', { pan: this.pan(o.p) });
        const f = this.F[o.p];
        if (f && !this.queue.busy) f.stumble();
        break;
      }
      case 'ready':
        announcer.say(o.p, t('specialReady'), { kind: 'ready', dur: 2200 });
        sfx.play('ready', { pan: this.pan(o.p) });
        break;
      case 'attack': this.queue.push(() => this.attack(o), 'attack'); break;
      case 'clash': this.queue.push(() => this.clash(o), 'clash'); break;
      case 'special': {
        // normally nobody answers while a special plays: answers given meanwhile would only line up
        // attacks behind it. With "attack during specials" on, only the player using it waits.
        const both = this.waitDuringSpecial;
        if (!both) panels[o.p] && panels[o.p].setHardLock(true, 'special');
        else if (this.specialsLeft++ === 0) this.lockForSpecial(o.p);
        this.queue.push(() => this.special(o, both), 'special');
        break;
      }
      case 'end': this.ended = true; this.queue.push(() => this.end(o), 'end'); break;
      default: break;
    }
  }

  vibrate(ms) { this.s.vibrate && this.s.vibrate(ms); }

  /** Player p's special: p's panel shows it, the other player's panel waits. */
  lockForSpecial(p) {
    const { panels } = this.s;
    panels[p] && panels[p].setHardLock(true, 'special');
    panels[1 - p] && panels[1 - p].setHardLock(true, 'defend');
  }

  setHp(p, hp) {
    this.shownHp[p] = hp;
    this.s.panels[p] && this.s.panels[p].setHp(hp);
    const low = Math.min(...this.shownHp) / CONFIG.maxHp * 100 < CONFIG.lowHpPercent;
    this.s.music.setIntense(low);
  }

  // ---------- basic attack ----------
  async attack(o) {
    const { world, clock, sfx, overlay, announcer } = this.s;
    const A = this.F[o.p], D = this.F[1 - o.p];
    if (!A || !D) return;
    // wait for any knockdown/get-up to finish
    while (D.state === 'down' || A.state === 'down') await clock.wait(0.1);
    const move = MOVES[o.move] || MOVES.lurus;
    A.state = 'attack';
    A.setFace('attack');
    const strikeX = D.root.position.x - A.dir * move.reach;
    A.pose('dashLean', 0.08);
    sfx.play('whoosh', { pan: this.pan(o.p) });
    await A.moveTo(strikeX, CONFIG.dashTime, { ease: 'out' });
    let hitPoint = null;
    await A.play(o.move, {
      onHit: () => {
        hitPoint = A.point(move.limb, V());
        hitPoint.lerp(D.chestPoint(V()), 0.4);
        this.impact(o, A, D, hitPoint, move);
      },
    });
    announcer.say(o.p, t('hit'), { kind: 'hit', sub: t(move.name) });
    if (!o.ko) {
      A.pose('guard', 0.1);
      await A.moveTo(A.homeX, 0.32, { ease: 'inout' });
      A.state = 'idle';
    }
  }

  impact(o, A, D, point, move) {
    const { world, clock, sfx, overlay } = this.s;
    clock.hitStop(CONFIG.hitStopFrames);
    world.cam.addShake(o.ko ? 0.9 : 0.45);
    world.cam.punchIn(point, o.ko ? 0.6 : 0.35);
    world.fx.hit(point, { color: A.def.color2, dir: V(A.dir, 0, 0), big: o.ko });
    sfx.play(move.limb.startsWith('foot') ? 'kick' : 'punch', { pan: this.pan(1 - o.p) });
    overlay.damage(point.clone().add(V(0, 0.4, 0)), world.cam.camera, '-' + o.damage, { color: '#ffffff' });
    this.setHp(1 - o.p, o.snap[1 - o.p].hp);
    world.arena.cheer(0.5);
    this.vibrate(35);
    if (o.ko) this.koPromise = this.koSequence(o.p, D);
    else D.hurt();
  }

  // ---------- clash ----------
  async clash(o) {
    const { world, clock, sfx, announcer } = this.s;
    const [P1, P2] = this.F;
    while (P1.state === 'down' || P2.state === 'down') await clock.wait(0.1);
    announcer.say(0, t('clash'), { kind: 'clash' });
    announcer.say(1, t('clash'), { kind: 'clash' });
    P1.state = P2.state = 'attack';
    P1.setFace('attack'); P2.setFace('attack');
    P1.pose('dashLean', 0.08); P2.pose('dashLean', 0.08);
    sfx.play('whoosh', { pan: -0.3 }); sfx.play('whoosh', { pan: 0.3 });
    const mid = (P1.root.position.x + P2.root.position.x) / 2;
    await Promise.all([P1.moveTo(mid - 0.62, 0.2), P2.moveTo(mid + 0.62, 0.2)]);
    const center = V(mid, 1.0, 0);
    world.cam.punchIn(center, 0.4);
    for (let i = 0; i < 6; i++) {
      const a = i % 2 ? 'flurryA' : 'flurryB', b = i % 2 ? 'flurryB' : 'flurryA';
      P1.pose(a, 0.06); P2.pose(b, 0.06);
      await clock.wait(0.07);
      const p = center.clone().add(V((Math.random() - 0.5) * 0.2, (Math.random() - 0.5) * 0.4, 0.1));
      world.fx.clashBurst(p);
      world.cam.addShake(0.15);
      sfx.play(i % 2 ? 'punch' : 'kick', { pan: (Math.random() - 0.5) * 0.4 });
      await clock.wait(0.05);
    }
    clock.hitStop(4);
    sfx.play('clash');
    world.fx.mesh.ring(center, { color: 0xbfe8ff, from: 0.3, to: 4, dur: 0.45, axis: 'face', opacity: 0.7 });
    world.fx.mesh.ring(V(mid, 0.05, 0), { color: 0xffffff, from: 0.3, to: 3.5, dur: 0.5, axis: 'ground' });
    world.fx.sparks(center, { count: 40, color: 0xffffff, color2: 0x7ad7ff, speed: 10 });
    world.cam.addShake(0.5);
    world.arena.cheer(0.4);
    this.vibrate(25);
    P1.anim.squash(1.15, 0.85); P2.anim.squash(1.15, 0.85);
    P1.pose('hurt', 0.08); P2.pose('hurt', 0.08);
    await Promise.all([P1.moveTo(P1.homeX, 0.4, { arc: 0.35 }), P2.moveTo(P2.homeX, 0.4, { arc: 0.35 })]);
    P1._land(); P2._land();
    P1.pose('guard', 0.2); P2.pose('guard', 0.2);
    P1.setFace('focus'); P2.setFace('focus');
    P1.state = P2.state = 'idle';
  }

  // ---------- special ----------
  async special(o, both = true) {
    const { world, clock, sfx, overlay, cutin, panels } = this.s;
    const A = this.F[o.p], D = this.F[1 - o.p];
    const gen = this.queue.generation;
    while (D.state === 'down' || A.state === 'down' || A.state === 'attack') await clock.wait(0.1);
    if (both) this.lockForSpecial(o.p); // again: the other player's special may have played just before this one
    A.state = 'special';
    world.arena.cheer(0.3);
    const spec = getSpecial(A.def.special);
    let knock = null;
    const ctx = {
      attacker: A, defender: D, side: o.p, fx: world.fx, clock, cam: world.cam, overlay, cutin, audio: sfx,
      portrait: getPortrait(A.def.id, 'cutin'), preview: false, ko: !!o.ko,
      addTicker: (fn) => world.addTicker(fn),
      dimScene: (on) => { overlay.dim(on, 0.5); world.gr.post.grade.uniforms.uDim.value = on ? 1 : 0; },
      // knock: optional { distance, arc, fly } for how far and high the opponent is thrown
      impact: (knockOpts = {}) => {
        clock.hitStop(CONFIG.hitStopFrames + 3);
        world.cam.addShake(1.0);
        world.cam.punchIn(D.chestPoint(V()), 0.5);
        // a finishing blow shows the K.O. banner instead
        if (!o.ko) overlay.bigText(t('specialHit'), { kind: 'special', color: A.def.color2, color2: A.def.color, sub: o.damage ? `-${o.damage} HP` : '', dur: 1500 });
        overlay.damage(D.chestPoint(V()).add(V(0, 0.6, 0)), world.cam.camera, '-' + o.damage, { big: true, color: A.def.color2 });
        this.setHp(1 - o.p, o.snap[1 - o.p].hp);
        world.arena.cheer(1.2);
        sfx.play('cheer', { pan: 0 });
        this.vibrate(90);
        if (o.ko) { knock = this.koPromise = this.koSequence(o.p, D, knockOpts); return knock; }
        knock = D.knockdown({ getUp: true, ...knockOpts });
        return Promise.resolve();
      },
    };
    try { await spec.play(ctx); } finally {
      ctx.dimScene(false);
      world.cam.setMode('side');
      A.state = 'idle';
      A.setFace('focus');
      if (!both && !this.ended) panels[o.p] && panels[o.p].setHardLock(false);
    }
    try { if (knock) await knock; } finally {
      // both players answer again together, once the special is over and the fallen fighter is back up
      if (both && gen === this.queue.generation) {
        this.specialsLeft = Math.max(0, this.specialsLeft - 1);
        if (!this.ended && this.specialsLeft === 0) panels.forEach((pn) => pn && pn.setHardLock(false));
      }
    }
  }

  /** Debug: play any special visually from player p (no damage). */
  async debugSpecial(id, p) {
    const A = this.F[p], D = this.F[1 - p];
    const def = A.def;
    A.def = { ...def, special: id };
    const o = { p, damage: 0, ko: false, snap: [{ hp: this.shownHp[0] }, { hp: this.shownHp[1] }] };
    o.snap[1 - p].hp = this.shownHp[1 - p];
    this.queue.push(async () => { try { await this.special(o, this.waitDuringSpecial); } finally { A.def = def; } }, 'debug');
  }

  // ---------- KO ----------
  async koSequence(winnerP, loser, knockOpts = {}) {
    const { world, clock, sfx, overlay } = this.s;
    this.s.panels.forEach((p) => p && p.setHardLock(true, 'locked'));
    clock.scale = CONFIG.koSlowMo;
    sfx.play('ko');
    sfx.play('gasp', { delay: 0.1 });
    world.cam.setMode('orbit', { center: loser.root.position.clone().add(V(-loser.dir * 0.6, 0, 0)), angle: 0.3 * -loser.dir, radius: 6 });
    overlay.bigText(t('ko'), { kind: 'ko', color: '#ffe14d', color2: '#ff3b3b', dur: 2600 });
    overlay.flash('#ffffff', 300, 0.7);
    this.vibrate(200);
    await loser.knockdown({ getUp: false, ko: true, distance: 1.7, ...knockOpts });
    clock.scale = 1;
  }

  async end(o) {
    const { world, clock, sfx, overlay, panels } = this.s;
    panels.forEach((p) => p && p.setHardLock(true, 'locked'));
    if (this.koPromise) { await this.koPromise; this.koPromise = null; }
    else if (o.reason === 'ko' && o.winner !== 'draw') {
      // forced KO (debug / opponent left): play the fall now
      this.setHp(1 - o.winner, 0);
      const L = this.F[1 - o.winner];
      if (L.state !== 'down') await this.koSequence(o.winner, L);
    }
    if (o.reason === 'time') {
      overlay.bigText(t('timeUp'), { kind: 'ko', color: '#ffffff', color2: '#7ad7ff', dur: 1800 });
      sfx.play('ko');
      await clock.wait(1.6);
    } else if (o.reason === 'left') {
      overlay.bigText(t('oppLeft'), { kind: 'result', dur: 1800 });
      await clock.wait(1.2);
    } else {
      await clock.wait(0.6);
    }
    clock.scale = 1;
    world.cam.setMode('side');
    if (o.winner === 'draw') {
      overlay.bigText(t('draw'), { kind: 'result', color: '#ffffff', color2: '#ffd23f', dur: 2000 });
      this.F.forEach((f) => f.setFace('neutral'));
      await clock.wait(2);
    } else {
      const W = this.F[o.winner], L = this.F[1 - o.winner];
      if (L.state !== 'down') { L.setFace('hurt'); L.pose('hurt', 0.3); }
      await W.moveTo(W.homeX, 0.3, { ease: 'inout' });
      world.cam.setMode('victory', { center: W.root.position.clone() });
      sfx.play('victory');
      sfx.play('cheer');
      world.arena.cheer(1.5);
      world.fx.confetti(W.root.position.clone(), { count: 160 });
      await W.victory();
      await clock.wait(1.6);
    }
    this.onFinished && this.onFinished(o);
  }
}
