// Online room flow: menu, create (host), join (guest), lobby, presence, rejoin and leaving.
// Room data lives at rooms/<CODE> (see README / database.rules.json for the layout).
import { CONFIG } from '../config.js';
import { t } from '../lang/index.js';
import { settings, saveSettings } from '../settings.js';
import { getFighterDef } from '../fighters/roster.js';
import { getPortrait } from '../fighters/portrait.js';
import { getArena } from '../arenas/index.js';
import { showScreen, modal, esc, $ } from '../ui/dom.js';
import { cloudTransition } from '../ui/transition.js';
import { getTransport, wantedTransport } from './transport.js';
import { OnlineGame } from './onlineGame.js';

const SS_KEY = 'pm-room';
const rememberRoom = (code) => { try { code ? sessionStorage.setItem(SS_KEY, code) : sessionStorage.removeItem(SS_KEY); } catch (e) { /* ignore */ } };
export const rememberedRoom = () => { try { return sessionStorage.getItem(SS_KEY); } catch (e) { return null; } };

export function makeCode() {
  const c = CONFIG.roomCodeChars;
  let s = '';
  const rnd = new Uint32Array(CONFIG.roomCodeLength);
  crypto.getRandomValues(rnd);
  for (let i = 0; i < CONFIG.roomCodeLength; i++) s += c[rnd[i] % c.length];
  return s;
}
const cleanCode = (s) => (s || '').toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, CONFIG.roomCodeLength);
const myName = (slot) => settings.onlineName || t(slot === 'p2' ? 'player2' : 'player1');

let session = null;

async function connect() {
  if (navigator.onLine === false) throw new Error('offline');
  const tr = await Promise.race([
    getTransport(),
    new Promise((_, rej) => setTimeout(() => rej(new Error('timeout')), 15000)),
  ]);
  return tr;
}
function errText(e) {
  const m = String(e?.message || e);
  if (m === 'offline' || navigator.onLine === false) return t('errOffline');
  if (m === 'notfound') return t('errWrongCode');
  if (m === 'full') return t('errFull');
  if (m === 'closed') return t('errClosed');
  // Firebase set-up problems: say which one, so it can be fixed in the console
  const code = String(e?.code || '') + ' ' + m;
  if (/admin-restricted-operation|operation-not-allowed|ADMIN_ONLY_OPERATION/i.test(code)) return t('errAnonOff');
  if (/unauthorized-domain/i.test(code)) return t('errDomain');
  if (/permission[_ -]denied/i.test(code)) return t('errRules');
  return t('errGeneric') + (e?.code || m ? ` (${e?.code || m})` : '');
}

/** Entry point from the title screen (or a ?room=CODE link). */
export function openOnlineMenu(app, code = null) {
  if (!wantedTransport()) {
    modal(t('onlineNotSetup'), `<p>${esc(t('onlineNotSetupBody'))}</p>`, [{ label: t('close'), value: true }]).then(() => { if (code) app.goTitle(); });
    if (code) app.goTitle(true);
    return;
  }
  const remembered = rememberedRoom();
  cloudTransition(async () => {
    app.endGame();
    app.titlePose = null;
    app.hud.show(false);
    renderMenu(app, code || remembered || '');
  }).then(() => { if (code || remembered) joinFlow(app, code || remembered); });
}

function renderMenu(app, code = '', msg = '', err = false) {
  const el = showScreen(`
    <div class="card glass" style="margin-top:auto;margin-bottom:auto;max-width:460px">
      <h2>🌐 ${esc(t('online'))}</h2>
      <h3>${esc(t('name'))}</h3>
      <input type="text" class="code-input" style="font-size:20px;letter-spacing:1px;text-transform:none" maxlength="12" data-name value="${esc(settings.onlineName)}" placeholder="${esc(t('player'))}">
      <div class="row-btns" style="margin-top:14px"><button type="button" class="btn" data-act="create">➕ ${esc(t('createRoom'))}</button></div>
      <h3 style="margin-top:18px">${esc(t('joinRoom'))}</h3>
      <input type="text" class="code-input" data-code maxlength="${CONFIG.roomCodeLength}" autocomplete="off" autocapitalize="characters" spellcheck="false" placeholder="${esc('ABC234')}" value="${esc(code)}">
      <div class="msg ${err ? 'err' : ''}" data-msg>${esc(msg || t('enterCode'))}</div>
      <div class="row-btns"><button type="button" class="btn blue" data-act="join">▶ ${esc(t('join'))}</button></div>
      <div class="row-btns"><button type="button" class="btn ghost small" data-act="back">◀ ${esc(t('back'))}</button></div>
    </div>
    ${wantedTransport() === 'local' ? `<div class="test-badge">${esc(t('testTransport'))}</div>` : ''}`, 'scrim');
  const nameIn = el.querySelector('[data-name]'), codeIn = el.querySelector('[data-code]');
  nameIn.addEventListener('input', () => { settings.onlineName = nameIn.value.trim().slice(0, 12); saveSettings(); });
  codeIn.addEventListener('input', () => { const c = cleanCode(codeIn.value); if (c !== codeIn.value) codeIn.value = c; });
  el.querySelector('[data-act="create"]').addEventListener('click', () => app.openSetup('host'));
  el.querySelector('[data-act="join"]').addEventListener('click', () => joinFlow(app, cleanCode(codeIn.value)));
  el.querySelector('[data-act="back"]').addEventListener('click', () => app.goTitle());
  app.refreshScreen = () => renderMenu(app, codeIn.value);
}
const setMsg = (txt, err = false) => { const m = $('[data-msg]'); if (m) { m.textContent = txt; m.classList.toggle('err', err); } };

/** Host: create a room with the chosen settings, then open the lobby. */
export async function hostCreate(app) {
  setMsg(t('connecting'));
  try {
    const tr = await connect();
    const s = settings.setup;
    let code = null;
    for (let i = 0; i < 8 && !code; i++) {
      const c = makeCode();
      const res = await tr.transaction('rooms/' + c, (cur) => {
        if (cur !== null) return undefined;
        return {
          host: tr.uid, status: 'lobby', createdAt: tr.serverTimestamp(),
          settings: { topic: s.topic, level: s.level, arena: s.arena, timer: !!settings.timer },
          players: { p1: { uid: tr.uid, name: myName('p1'), fighter: settings.onlineFighter || s.p1.fighter, ready: false, online: true, rematch: 0 } },
        };
      });
      if (res.committed) code = c;
    }
    if (!code) throw new Error('create');
    await enterRoom(app, tr, code, 'p1');
  } catch (e) {
    console.error(e);
    modal(t('createRoom'), `<p>${esc(errText(e))}</p>`, [{ label: t('close'), value: 1 }]);
  }
}

async function joinFlow(app, code) {
  if (!code || code.length !== CONFIG.roomCodeLength) { setMsg(t('errWrongCode'), true); return; }
  setMsg(t('connecting'));
  try {
    const tr = await connect();
    const room = await tr.get('rooms/' + code);
    if (!room) throw new Error('notfound');
    if (room.status === 'closed') throw new Error('closed');
    let slot = null;
    if (room.players?.p1?.uid === tr.uid) slot = 'p1';
    else if (room.players?.p2?.uid === tr.uid) slot = 'p2';
    else {
      if (room.players?.p2) throw new Error('full');
      if (room.status !== 'lobby') throw new Error('closed');
      const res = await tr.transaction(`rooms/${code}/players/p2`, (cur) => {
        if (cur !== null) return undefined;
        return { uid: tr.uid, name: myName('p2'), fighter: settings.onlineFighter || 'arjun', ready: false, online: true, rematch: 0 };
      });
      if (!res.committed) throw new Error('full');
      slot = 'p2';
    }
    await enterRoom(app, tr, code, slot);
  } catch (e) {
    console.warn(e);
    rememberRoom(null);
    setMsg(errText(e), true);
  }
}

/** Enter (or re-enter) a room as p1 (host) or p2 (guest). */
async function enterRoom(app, tr, code, slot) {
  if (session) session.dispose();
  session = new RoomSession(app, tr, code, slot);
  rememberRoom(code);
  await session.start();
}

export class RoomSession {
  constructor(app, tr, code, slot) {
    this.app = app; this.tr = tr; this.code = code; this.slot = slot;
    this.myIndex = slot === 'p1' ? 0 : 1;
    this.isHost = slot === 'p1';
    this.base = 'rooms/' + code;
    this.room = null; this.unsubs = []; this.game = null; this.view = null;
  }

  path(p) { return this.base + '/' + p; }

  async start() {
    const tr = this.tr;
    await tr.update(this.path('players/' + this.slot), { online: true });
    tr.onDisconnect(this.path('players/' + this.slot), 'update', { online: false });
    this.unsubs.push(tr.onConnection((c) => {
      if (c) tr.update(this.path('players/' + this.slot), { online: true }).catch(() => {});
      this.connected = c;
    }));
    this.unsubs.push(tr.on(this.base, (room) => this.onRoom(room)));
  }

  onRoom(room) {
    if (this.disposed) return;
    const prev = this.room;
    this.room = room;
    if (!room) {
      // room deleted
      if (!this.leaving && (!this.game || !this.game.finishedShown)) {
        modal(t('online'), `<p>${esc(t('errClosed'))}</p>`, [{ label: t('mainMenu'), value: 1 }]).then(() => this.exitToTitle());
      }
      return;
    }
    if (room.status === 'playing' && room.match && !this.game) {
      this.startGame();
    } else if (this.game) {
      this.game.onRoom(room, prev);
    } else if (room.status === 'lobby' || room.status === 'over') {
      if (this.view === 'select') return;
      if (this.view !== 'lobby') cloudTransition(async () => { this.renderLobby(); }); else this.renderLobby();
    }
  }

  me() { return this.room?.players?.[this.slot] || {}; }
  opp() { return this.room?.players?.[this.isHost ? 'p2' : 'p1'] || null; }

  renderLobby() {
    this.view = 'lobby';
    const app = this.app, room = this.room;
    if (!room) return;
    app.hud.show(false);
    app.world.hideTurntable();
    const S = room.settings;
    if (app.world.arenaId !== S.arena) app.world.setArena(S.arena);
    app.world.cam.setMode('title');
    const slotHtml = (key) => {
      const p = room.players?.[key];
      const cls = key === 'p2' ? 'p2' : '';
      if (!p) return `<div class="lobby-slot ${cls}"><div class="msg">${esc(t('waitingGuest'))}</div></div>`;
      const d = getFighterDef(p.fighter);
      const mine = key === this.slot;
      return `<div class="lobby-slot ${cls}">
        <b style="color:var(--pc)">${esc(key === 'p1' ? t('host') : t('guest'))} ${mine ? `<span class="you">${esc(t('you'))}</span>` : ''}</b>
        <button type="button" class="fighter-pick" ${mine ? 'data-pick' : 'disabled'} style="--fc:${d.color};--fc2:${d.color2}"><img src="${getPortrait(d.id)}" alt=""><span>${esc(p.name)}</span><small>${esc(t(d.nameKey))}${mine ? ' ▸' : ''}</small></button>
        <span class="ready-badge ${p.ready ? 'on' : ''}">${p.online === false ? '⚠ offline' : esc(p.ready ? '✔ ' + t('ready') : t('notReady'))}</span>
      </div>`;
    };
    const bothReady = room.players?.p1?.ready && room.players?.p2?.ready;
    const link = shareLink(this.code);
    const el = showScreen(`
      <div class="card glass" style="max-width:560px;margin-top:auto">
        <h2>${esc(t('lobby'))}</h2>
        <div style="text-align:center;color:var(--muted)">${esc(t('roomCode'))}</div>
        <div class="room-code" data-code>${esc(this.code)}</div>
        <div class="row-btns" style="margin:0 0 10px">
          <button type="button" class="btn small ghost" data-act="copy">📋 ${esc(t('copy'))}</button>
          <button type="button" class="btn small ghost" data-act="share">📤 ${esc(t('share'))}</button>
        </div>
        <div class="lobby-players">${slotHtml('p1')}${slotHtml('p2')}</div>
        <div class="msg">${esc(t(getArena(S.arena).nameKey))} · ${esc(t('t_' + S.topic))} · ${esc(t('l_' + S.level))} · ${S.timer ? '⏱ ' + CONFIG.roundTimerSec + 's' : '∞'}</div>
        <div class="msg" data-msg>${esc(this.isHost ? (room.players?.p2 ? '' : t('waitingGuest')) : t('waitingHost'))}</div>
        <div class="row-btns">
          <button type="button" class="btn ${this.me().ready ? 'ghost' : 'green'}" data-act="ready">${this.me().ready ? '✖ ' + esc(t('notReady')) : '✔ ' + esc(t('ready'))}</button>
          ${this.isHost ? `<button type="button" class="btn" data-act="start" ${bothReady ? '' : 'disabled'}>▶ ${esc(t('startMatch'))}</button>` : ''}
        </div>
        <div class="row-btns"><button type="button" class="btn ghost small" data-act="leave">🚪 ${esc(t('leaveRoom'))}</button></div>
      </div>
      ${this.tr.name === 'local' ? `<div class="test-badge">${esc(t('testTransport'))}</div>` : ''}`, 'scrim');
    el.querySelector('[data-act="copy"]').addEventListener('click', async (e) => {
      try { await navigator.clipboard.writeText(link); } catch (err) { /* clipboard blocked */ }
      e.currentTarget.textContent = '✔ ' + t('copied');
    });
    el.querySelector('[data-act="share"]').addEventListener('click', async () => {
      const text = t('shareText', this.code);
      if (navigator.share) { try { await navigator.share({ title: 'Pendekar Matematik', text, url: link }); } catch (err) { /* cancelled */ } }
      else { try { await navigator.clipboard.writeText(text + ' ' + link); setMsg(t('copied')); } catch (err) { /* ignore */ } }
    });
    el.querySelector('[data-act="ready"]').addEventListener('click', () => this.tr.update(this.path('players/' + this.slot), { ready: !this.me().ready }));
    el.querySelector('[data-act="start"]')?.addEventListener('click', () => this.hostStartMatch());
    el.querySelector('[data-act="leave"]').addEventListener('click', () => this.leave());
    el.querySelector('[data-pick]')?.addEventListener('click', async () => {
      this.view = 'select';
      app.world.showFighters(false);
      const id = await app.selectFighter(-1, this.me().fighter);
      settings.onlineFighter = id; saveSettings();
      await this.tr.update(this.path('players/' + this.slot), { fighter: id });
      this.renderLobby();
    });
    // show both fighters on the mat behind the lobby
    const p1 = room.players?.p1, p2 = room.players?.p2;
    app.world.setFighters(getFighterDef(p1?.fighter || 'aisyah'), getFighterDef(p2?.fighter || 'arjun')).then(() => {
      app.world.showFighters(true);
      if (!p2) app.world.fighters[1].root.visible = false;
    });
    app.refreshScreen = () => this.renderLobby();
  }

  /** Host starts round 1 (or the next round for a rematch). */
  async hostStartMatch() {
    const room = this.room;
    if (!this.isHost || !room?.players?.p2) return;
    const round = (room.match?.round || 0) + 1;
    await this.tr.update(this.base, {
      status: 'playing',
      match: { round, startAt: this.tr.serverNow() + 4200, state: null, outcomes: null },
    });
  }

  startGame() {
    this.view = 'game';
    this.game = new OnlineGame(this.app, this);
    this.app.endGame();
    this.app.game = this.game;
    this.game.start();
  }

  /** Leave the room (from lobby, results or the in-match "Keluar Bilik"). */
  async leave() {
    this.leaving = true;
    const tr = this.tr, room = this.room;
    try {
      if (this.game && !this.game.over && room?.status === 'playing') await this.game.forfeit();
      tr.cancelOnDisconnect(this.path('players/' + this.slot));
      const opp = this.opp();
      const deleteRoom = !opp || opp.online === false || room?.status === 'over' && opp.left;
      if (deleteRoom || (room?.status === 'lobby' && this.isHost)) await tr.remove(this.base);
      else if (room?.status === 'lobby' && !this.isHost) await tr.remove(this.path('players/p2'));
      else await tr.update(this.path('players/' + this.slot), { online: false, left: true, ready: false });
    } catch (e) { console.warn(e); }
    this.exitToTitle();
  }

  exitToTitle() {
    rememberRoom(null);
    this.dispose();
    if (session === this) session = null;
    // drop ?room= from the URL so a refresh doesn't rejoin
    if (location.search.includes('room=')) {
      const u = new URL(location.href); u.searchParams.delete('room'); history.replaceState(null, '', u);
    }
    this.app.goTitle();
  }

  dispose() {
    this.disposed = true;
    this.unsubs.forEach((u) => { try { u(); } catch (e) { /* ignore */ } });
    this.unsubs = [];
    if (this.game) { this.game.destroy(); if (this.app.game === this.game) this.app.game = null; this.game = null; }
  }
}

export function shareLink(code) {
  const u = new URL(location.href);
  u.search = '';
  u.searchParams.set('room', code);
  if (wantedTransport() === 'local') u.searchParams.set('transport', 'local');
  return u.toString();
}
