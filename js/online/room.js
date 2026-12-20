// Online room flow: menu, create (host), join (guest), lobby, presence, rejoin and leaving.
// Room data lives at rooms/<CODE> (see README / database.rules.json for the layout).
//
// Two kinds of room:
//  - normal: the host is Player 1 and the referee; a friend joins as Player 2.
//  - big screen ("Skrin Besar", settings.screen): a projector creates the room with two empty seats. It is the
//    referee and shows the fight, and has no seat. The first phone to join is Player 1, the next Player 2, and
//    the phones are controllers (question, answers, SPECIAL). A seat opens again when its player leaves and the
//    code stays the same, so a class can take turns.
import { CONFIG } from '../config.js';
import { t } from '../lang/index.js';
import { settings, saveSettings } from '../settings.js';
import { getFighterDef } from '../fighters/roster.js';
import { getPortrait } from '../fighters/portrait.js';
import { getArena, ARENAS } from '../arenas/index.js';
import { TOPICS, LEVELS } from '../questions/index.js';
import { showScreen, modal, chips, wireChips, esc, $ } from '../ui/dom.js';
import { cloudTransition } from '../ui/transition.js';
import { qrDataUrl } from '../ui/qr.js';
import { getTransport, wantedTransport } from './transport.js';
import { OnlineGame } from './onlineGame.js';

const SS_KEY = 'pm-room';
const KEYS = ['p1', 'p2'];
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
const settingsLine = (S) => `${esc(t(getArena(S.arena).nameKey))} · ${esc(t('t_' + S.topic))} · ${esc(t('l_' + S.level))} · ${S.timer ? '⏱ ' + CONFIG.roundTimerSec + 's' : '∞'}${S.specialAttack ? ' · ⚔ ' + esc(t('specialAttackShort')) : ''}`;
const deniedErr = (e) => /permission[_ -]denied/i.test(String(e?.code || '') + ' ' + String(e?.message || e));
const testBadge = () => (wantedTransport() === 'local' ? `<div class="test-badge">${esc(t('testTransport'))}</div>` : '');
// a seat counts as present unless its phone has gone offline
const here = (p) => !!p && p.online !== false;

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
  if (m === 'seatsFull') return t('errSeatsFull');
  if (m === 'busy') return t('errBusy');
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
      <input type="text" class="code-input name-input" maxlength="12" data-name value="${esc(settings.onlineName)}" placeholder="${esc(t('player'))}">
      <div class="row-btns" style="margin-top:14px">
        <button type="button" class="btn" data-act="create">➕ ${esc(t('createRoom'))}</button>
        <button type="button" class="btn purple" data-act="screen">📺 ${esc(t('bigScreen'))}</button>
      </div>
      <div class="msg small">${esc(t('bigScreenDesc'))}</div>
      <h3 style="margin-top:14px">${esc(t('joinRoom'))}</h3>
      <input type="text" class="code-input" data-code maxlength="${CONFIG.roomCodeLength}" autocomplete="off" autocapitalize="characters" spellcheck="false" placeholder="${esc('ABC234')}" value="${esc(code)}">
      <div class="msg ${err ? 'err' : ''}" data-msg>${esc(msg || t('enterCode'))}</div>
      <div class="row-btns"><button type="button" class="btn blue" data-act="join">▶ ${esc(t('join'))}</button></div>
      <div class="row-btns"><button type="button" class="btn ghost small" data-act="back">◀ ${esc(t('back'))}</button></div>
    </div>
    ${testBadge()}`, 'scrim');
  const nameIn = el.querySelector('[data-name]'), codeIn = el.querySelector('[data-code]');
  nameIn.addEventListener('input', () => { settings.onlineName = nameIn.value.trim().slice(0, 12); saveSettings(); });
  codeIn.addEventListener('input', () => { const c = cleanCode(codeIn.value); if (c !== codeIn.value) codeIn.value = c; });
  el.querySelector('[data-act="create"]').addEventListener('click', () => app.openSetup('host'));
  el.querySelector('[data-act="screen"]').addEventListener('click', () => app.openSetup('screen'));
  el.querySelector('[data-act="join"]').addEventListener('click', () => joinFlow(app, cleanCode(codeIn.value)));
  el.querySelector('[data-act="back"]').addEventListener('click', () => app.goTitle());
  app.refreshScreen = () => renderMenu(app, codeIn.value);
}
const setMsg = (txt, err = false) => { const m = $('[data-msg]'); if (m) { m.textContent = txt; m.classList.toggle('err', err); } };

/** Create a room with the chosen settings, then open the lobby. big: a big-screen room with two empty seats. */
async function createRoom(app, big) {
  setMsg(t('connecting'));
  try {
    const tr = await connect();
    const s = settings.setup;
    // "attack during specials" is stored only when on, so rooms keep working with older database rules
    const S = { topic: s.topic, level: s.level, arena: s.arena, timer: !!settings.timer, ...(settings.specialAttack ? { specialAttack: true } : {}) };
    const room = big
      ? { host: tr.uid, status: 'lobby', createdAt: tr.serverTimestamp(), screenOnline: true, settings: { ...S, screen: true } }
      : {
        host: tr.uid, status: 'lobby', createdAt: tr.serverTimestamp(), settings: S,
        players: { p1: { uid: tr.uid, name: myName('p1'), fighter: settings.onlineFighter || s.p1.fighter, ready: false, online: true, rematch: 0 } },
      };
    let code = null;
    for (let i = 0; i < 8 && !code; i++) {
      const c = makeCode();
      const res = await tr.transaction('rooms/' + c, (cur) => (cur !== null ? undefined : room));
      if (res.committed) code = c;
    }
    if (!code) throw new Error('create');
    await enterRoom(app, tr, code, big ? 'screen' : 'p1', big);
  } catch (e) {
    console.error(e);
    // the big screen and "attack during specials" need the newer database rules: say so plainly
    const denied = deniedErr(e);
    const msg = denied && big ? t('errRulesScreen') : denied && settings.specialAttack ? t('errRulesSpecial') : errText(e);
    modal(t(big ? 'bigScreen' : 'createRoom'), `<p>${esc(msg)}</p>`, [{ label: t('close'), value: 1 }]);
  }
}
export const hostCreate = (app) => createRoom(app, false);
export const screenCreate = (app) => createRoom(app, true);

const claimSeat = (tr, code, k) => tr.transaction(`rooms/${code}/players/${k}`, (cur) => {
  if (cur !== null) return undefined;
  return { uid: tr.uid, name: myName(k), fighter: settings.onlineFighter || (k === 'p1' ? 'aisyah' : 'arjun'), ready: false, online: true, rematch: 0 };
});

async function joinFlow(app, code) {
  if (!code || code.length !== CONFIG.roomCodeLength) { setMsg(t('errWrongCode'), true); return; }
  setMsg(t('connecting'));
  try {
    const tr = await connect();
    const room = await tr.get('rooms/' + code);
    if (!room) throw new Error('notfound');
    if (room.status === 'closed') throw new Error('closed');
    const big = room.settings?.screen === true;
    const P = room.players || {};
    let slot = null;
    if (big && room.host === tr.uid) slot = 'screen'; // the big screen coming back after a refresh
    else if (P.p1?.uid === tr.uid) slot = 'p1';
    else if (P.p2?.uid === tr.uid) slot = 'p2';
    else if (big) {
      // the first free seat: Player 1, then Player 2
      if (P.p1 && P.p2) throw new Error('seatsFull');
      if (room.status === 'playing') throw new Error('busy');
      for (const k of KEYS) {
        if (P[k]) continue;
        const res = await claimSeat(tr, code, k);
        if (res.committed) { slot = k; break; }
      }
      if (!slot) throw new Error('seatsFull');
    } else {
      if (P.p2) throw new Error('full');
      if (room.status !== 'lobby') throw new Error('closed');
      const res = await claimSeat(tr, code, 'p2');
      if (!res.committed) throw new Error('full');
      slot = 'p2';
    }
    await enterRoom(app, tr, code, slot, big);
  } catch (e) {
    console.warn(e);
    rememberRoom(null);
    setMsg(errText(e), true);
  }
}

/** Enter (or re-enter) a room as p1, p2 or (big-screen rooms) the screen. */
async function enterRoom(app, tr, code, slot, big) {
  if (session) session.dispose();
  session = new RoomSession(app, tr, code, slot, big);
  rememberRoom(code);
  await session.start();
}

export class RoomSession {
  /** slot: 'p1' | 'p2' | 'screen' (the big screen, which has no seat). big: a big-screen room. */
  constructor(app, tr, code, slot, big = false) {
    this.app = app; this.tr = tr; this.code = code; this.slot = slot;
    this.screenRoom = !!big;
    this.isScreen = slot === 'screen';
    this.isController = this.screenRoom && !this.isScreen; // a phone in a big-screen room
    this.myIndex = slot === 'p1' ? 0 : slot === 'p2' ? 1 : -1;
    this.isHost = this.screenRoom ? this.isScreen : slot === 'p1'; // the referee
    this.base = 'rooms/' + code;
    this.room = null; this.unsubs = []; this.game = null; this.view = null;
    this.gameRound = 0; // the match round the current game was made for
    this.offSince = {}; // big screen: since when each seated phone has been offline
  }

  path(p) { return this.base + '/' + p; }
  get presencePath() { return this.isScreen ? this.path('screenOnline') : this.path('players/' + this.slot); }

  async start() {
    const tr = this.tr;
    const markOnline = () => (this.isScreen ? tr.set(this.presencePath, true) : tr.update(this.presencePath, { online: true }));
    await markOnline();
    if (this.isScreen) tr.onDisconnect(this.presencePath, 'set', false);
    else tr.onDisconnect(this.presencePath, 'update', { online: false });
    this.unsubs.push(tr.onConnection((c) => {
      if (c && !this.leaving) markOnline().catch(() => {});
      this.connected = c;
    }));
    this.unsubs.push(tr.on(this.base, (room) => this.onRoom(room)));
    const onResize = () => { if (this.view === 'lobby') this.frameLobby(); };
    window.addEventListener('resize', onResize);
    this.unsubs.push(() => window.removeEventListener('resize', onResize));
    if (this.isScreen) {
      const iv = setInterval(() => this.screenTick(), 1000);
      this.unsubs.push(() => clearInterval(iv));
    }
  }

  onRoom(room) {
    if (this.disposed) return;
    const prev = this.room;
    this.room = room;
    if (!room) {
      // room deleted
      if (!this.leaving && (!this.game || !this.game.finishedShown || this.screenRoom)) {
        this.leaving = true;
        this.tr.cancelOnDisconnect(this.presencePath);
        modal(t('online'), `<p>${esc(t('errClosed'))}</p>`, [{ label: t('mainMenu'), value: 1 }]).then(() => this.exitToTitle());
      }
      return;
    }
    if (this.isController && !this.leaving && room.players?.[this.slot]?.uid !== this.tr.uid) {
      // the big screen freed this seat for someone else
      this.leaving = true;
      this.tr.cancelOnDisconnect(this.presencePath);
      this.dispose();
      modal(t('bigScreen'), `<p>${esc(t('seatFreed'))}</p>`, [{ label: t('close'), value: 1 }]).then(() => this.exitToTitle());
      return;
    }
    if (this.screenRoom) { this.onBigRoom(room, prev); return; }
    if (room.status === 'playing' && room.match && !this.game) {
      this.startGame();
    } else if (this.game) {
      this.game.onRoom(room, prev);
    } else if (room.status === 'lobby' || room.status === 'over') {
      if (this.view === 'select') return;
      this.toLobby();
    }
  }

  /** Big-screen room, on the screen and on the phones. Every match gets a fresh game (the players can change). */
  onBigRoom(room, prev) {
    const m = room.match;
    if (room.status === 'playing' && m) {
      if (m.round !== this.gameRound) this.startGame();
      else if (this.game) this.game.onRoom(room, prev);
      return;
    }
    // lobby / over: a finished game stays on its results until the player (or the screen's timer) moves on
    if (this.game) this.game.onRoom(room, prev);
    else if (this.view !== 'select') this.toLobby();
    if (this.isScreen) this.screenCheck(room);
  }

  me() { return this.room?.players?.[this.slot] || {}; }
  opp() { return this.room?.players?.[this.slot === 'p1' ? 'p2' : 'p1'] || null; }

  /** Show the lobby, with a cloud transition when coming from another screen. */
  toLobby() {
    if (this.view === 'lobby') { this.renderLobby(); return; }
    if (this.view === 'to-lobby') return;
    this.view = 'to-lobby';
    cloudTransition(async () => { if (!this.disposed && this.view === 'to-lobby') this.renderLobby(); });
  }

  /** The fighters of the seated players stand on the mat behind the lobby (an empty seat shows nobody). */
  showLobbyFighters() {
    const P = this.room?.players || {};
    const app = this.app;
    app.world.setFighters(getFighterDef(P.p1?.fighter || 'aisyah'), getFighterDef(P.p2?.fighter || 'arjun')).then(() => {
      app.world.showFighters(true);
      KEYS.forEach((k, i) => { const f = app.world.fighters[i]; if (f && !this.room?.players?.[k]) f.root.visible = f.blob.visible = false; });
    });
  }

  renderLobby() {
    if (this.isScreen) { this.renderScreenLobby(); return; }
    this.view = 'lobby';
    const app = this.app, room = this.room;
    if (!room) return;
    app.hud.show(false);
    app.world.hideTurntable();
    const S = room.settings;
    if (app.world.arenaId !== S.arena) app.world.setArena(S.arena);
    app.world.cam.setMode('title');
    const big = this.screenRoom;
    const slotHtml = (key) => {
      const p = room.players?.[key];
      const cls = key === 'p2' ? 'p2' : '';
      if (!p) return `<div class="lobby-slot ${cls}"><div class="msg">${esc(t(big ? 'seatEmpty' : 'waitingGuest'))}</div></div>`;
      const d = getFighterDef(p.fighter);
      const mine = key === this.slot;
      const label = big ? t(key === 'p1' ? 'player1' : 'player2') : t(key === 'p1' ? 'host' : 'guest');
      return `<div class="lobby-slot ${cls}">
        <b style="color:var(--pc)">${esc(label)} ${mine ? `<span class="you">${esc(t('you'))}</span>` : ''}</b>
        <button type="button" class="fighter-pick" ${mine ? 'data-pick' : 'disabled'} style="--fc:${d.color};--fc2:${d.color2}"><img src="${getPortrait(d.id)}" alt=""><span>${esc(p.name)}</span><small>${esc(t(d.nameKey))}${mine ? ' ▸' : ''}</small></button>
        <span class="ready-badge ${p.ready ? 'on' : ''}">${p.online === false ? '⚠ ' + esc(t('offline')) : esc(p.ready ? '✔ ' + t('ready') : t('notReady'))}</span>
      </div>`;
    };
    const bothReady = room.players?.p1?.ready && room.players?.p2?.ready;
    const link = shareLink(this.code);
    let msg;
    if (big) msg = room.screenOnline === false ? '⚠ ' + t('screenOffline') : !this.opp() ? t('phoneWaitOther') : bothReady ? t('phoneStarting') : t('phoneReadyHint');
    else msg = this.isHost ? (room.players?.p2 ? '' : t('waitingGuest')) : t('waitingHost');
    // keep what is being typed in the name box when the lobby redraws
    const typing = document.activeElement?.matches?.('[data-myname]') ? { v: document.activeElement.value, a: document.activeElement.selectionStart, b: document.activeElement.selectionEnd } : null;
    const el = showScreen(`
      <div class="card glass" style="max-width:560px;margin-top:auto">
        <h2>${big ? '📺 ' + esc(t('bigScreen')) : esc(t('lobby'))}</h2>
        ${big ? `
        <h3>${esc(t('name'))}</h3>
        <input type="text" class="code-input name-input" maxlength="12" data-myname value="${esc(this.me().name || '')}" placeholder="${esc(t('player'))}">` : `
        <div style="text-align:center;color:var(--muted)">${esc(t('roomCode'))}</div>
        <div class="room-code" data-code>${esc(this.code)}</div>
        <div class="row-btns" style="margin:0 0 10px">
          <button type="button" class="btn small ghost" data-act="copy">📋 ${esc(t('copy'))}</button>
          <button type="button" class="btn small ghost" data-act="share">📤 ${esc(t('share'))}</button>
        </div>`}
        <div class="lobby-players" ${big ? 'style="margin-top:10px"' : ''}>${slotHtml('p1')}${slotHtml('p2')}</div>
        <div class="msg">${settingsLine(S)}</div>
        <div class="msg" data-msg>${esc(msg)}</div>
        <div class="row-btns">
          <button type="button" class="btn ${this.me().ready ? 'ghost' : 'green'}" data-act="ready">${this.me().ready ? '✖ ' + esc(t('notReady')) : '✔ ' + esc(t('ready'))}</button>
          ${this.isHost ? `<button type="button" class="btn" data-act="start" ${bothReady ? '' : 'disabled'}>▶ ${esc(t('startMatch'))}</button>` : ''}
        </div>
        <div class="row-btns"><button type="button" class="btn ghost small" data-act="leave">🚪 ${esc(t('leaveRoom'))}</button></div>
        ${big ? `<div class="msg small">${esc(t('roomCode'))}: <b>${esc(this.code)}</b></div>` : ''}
      </div>
      ${this.tr.name === 'local' ? `<div class="test-badge">${esc(t('testTransport'))}</div>` : ''}`, 'scrim');
    el.querySelector('[data-act="copy"]')?.addEventListener('click', async (e) => {
      try { await navigator.clipboard.writeText(link); } catch (err) { /* clipboard blocked */ }
      e.currentTarget.textContent = '✔ ' + t('copied');
    });
    el.querySelector('[data-act="share"]')?.addEventListener('click', async () => {
      const text = t('shareText', this.code);
      if (navigator.share) { try { await navigator.share({ title: 'Pendekar Matematik', text, url: link }); } catch (err) { /* cancelled */ } }
      else { try { await navigator.clipboard.writeText(text + ' ' + link); setMsg(t('copied')); } catch (err) { /* ignore */ } }
    });
    el.querySelector('[data-act="ready"]').addEventListener('click', () => this.tr.update(this.path('players/' + this.slot), { ready: !this.me().ready }));
    el.querySelector('[data-act="start"]')?.addEventListener('click', () => this.hostStartMatch());
    el.querySelector('[data-act="leave"]').addEventListener('click', () => this.leave());
    el.querySelector('[data-pick]')?.addEventListener('click', async () => {
      this.view = 'select';
      app.gr.viewOffsetTop = app.gr.viewOffsetBottom = 0; // the select screen frames its own way
      app.world.showFighters(false);
      const id = await app.selectFighter(-1, this.me().fighter);
      settings.onlineFighter = id; saveSettings();
      await this.tr.update(this.path('players/' + this.slot), { fighter: id });
      if (this.disposed) return;
      this.renderLobby();
    });
    const nameIn = el.querySelector('[data-myname]');
    if (nameIn) {
      if (typing) { nameIn.value = typing.v; nameIn.focus(); try { nameIn.setSelectionRange(typing.a, typing.b); } catch (e) { /* ignore */ } }
      nameIn.addEventListener('input', () => {
        const v = nameIn.value.trim().slice(0, 12);
        settings.onlineName = v; saveSettings();
        clearTimeout(this.nameTimer);
        this.nameTimer = setTimeout(() => { if (!this.disposed) this.tr.update(this.path('players/' + this.slot), { name: v || t(this.slot === 'p2' ? 'player2' : 'player1') }).catch((e) => console.warn(e)); }, 450);
      });
    }
    this.showLobbyFighters();
    requestAnimationFrame(() => this.frameLobby());
    app.refreshScreen = () => this.renderLobby();
  }

  // ---------- big screen ----------

  /** The projector's lobby: QR code + room code to join, both seats, and the fighters on the mat. */
  renderScreenLobby() {
    this.view = 'lobby';
    const app = this.app, room = this.room;
    if (!room) return;
    app.hud.show(false);
    app.world.hideTurntable();
    const S = room.settings;
    if (app.world.arenaId !== S.arena) app.world.setArena(S.arena);
    app.world.cam.setMode('title');
    const P = room.players || {};
    const seat = (k, i) => {
      const p = P[k];
      const label = esc(t(i ? 'player2' : 'player1'));
      if (!p) return `<div class="sl-seat ${k} empty"><b>${label}</b><div class="sl-empty"><span class="sl-phone">📱</span>${esc(t('seatEmpty'))}</div></div>`;
      const d = getFighterDef(p.fighter);
      const badge = p.online === false ? '⚠ ' + t('offline') : p.ready ? '✔ ' + t('ready') : t('notReady');
      return `<div class="sl-seat ${k}" style="--fc:${d.color};--fc2:${d.color2}">
        <b>${label}</b>
        <img src="${getPortrait(d.id)}" alt="">
        <div class="sl-name">${esc(p.name)}</div>
        <small>${esc(t(d.nameKey))}</small>
        <span class="ready-badge ${here(p) && p.ready ? 'on' : ''}">${esc(badge)}</span>
        <button type="button" class="sl-kick" data-kick="${k}" aria-label="${esc(t('freeSeat'))}" title="${esc(t('freeSeat'))}">✖</button>
      </div>`;
    };
    const n = KEYS.filter((k) => P[k]).length;
    const both = n === 2 && KEYS.every((k) => here(P[k]) && P[k].ready);
    const status = n === 0 ? t('waitTwo') : n === 1 ? t('waitOther') : both ? t('startingSoon') : t('pressReady');
    const link = shareLink(this.code);
    const shortLink = link.replace(/^https?:\/\//, '').replace(/\?.*$/, '');
    const el = showScreen(`
      <div class="sl-top glass">
        <img class="sl-qr" data-qr alt="">
        <div class="sl-join">
          <div class="sl-title">📱 ${esc(t('joinWithPhone'))}</div>
          <div class="sl-how">${esc(t('screenHow'))}</div>
          <div class="sl-url">${esc(shortLink)}</div>
          <div class="sl-codelbl">${esc(t('roomCode'))}</div>
          <div class="room-code sl-code">${esc(this.code)}</div>
        </div>
      </div>
      <div class="sl-seats">${seat('p1', 0)}${seat('p2', 1)}</div>
      <div class="sl-bottom glass">
        <div class="sl-status ${both ? 'go' : ''}">${esc(status)}</div>
        <div class="msg">${settingsLine(S)}</div>
        <div class="row-btns">
          <button type="button" class="btn small ghost" data-act="settings">⚙ ${esc(t('roomSettings'))}</button>
          <button type="button" class="btn small ghost" data-act="close">✖ ${esc(t('closeRoom'))}</button>
        </div>
      </div>
      ${this.tr.name === 'local' ? `<div class="test-badge">${esc(t('testTransport'))}</div>` : ''}`, 'screen-lobby');
    qrDataUrl(link).then((u) => { const img = el.querySelector('[data-qr]'); if (img) img.src = u; }).catch((e) => console.warn('QR', e));
    el.querySelectorAll('[data-kick]').forEach((b) => b.addEventListener('click', () => this.confirmFreeSeat(b.dataset.kick)));
    el.querySelector('[data-act="settings"]').addEventListener('click', () => this.editSettings());
    el.querySelector('[data-act="close"]').addEventListener('click', () => this.confirmClose());
    this.showLobbyFighters();
    requestAnimationFrame(() => this.frameLobby());
    app.refreshScreen = () => this.renderLobby();
  }

  /**
   * Frame the fighters where the lobby leaves room for them: between the projector's top and bottom
   * cards, or above a phone's card. When a card fills nearly the whole screen (a laptop, a landscape
   * phone) there is no gap worth using and the fighters stay behind it.
   */
  frameLobby() {
    if (this.view !== 'lobby' || this.disposed) return;
    const H = window.innerHeight;
    let top = 0, bottom = 0;
    if (this.isScreen) {
      const a = $('.sl-top')?.getBoundingClientRect(), b = $('.sl-bottom')?.getBoundingClientRect();
      if (!a || !b) return;
      top = a.bottom; bottom = H - b.top;
    } else {
      const c = $('#screens .card')?.getBoundingClientRect();
      if (c && c.top >= Math.max(150, H * 0.25)) bottom = H - c.top + 4;
    }
    const gr = this.app.gr;
    gr.viewOffsetTop = Math.max(0, Math.round(top));
    gr.viewOffsetBottom = Math.max(0, Math.round(bottom));
  }

  /** Screen: start as soon as both seated players are present and ready (a short pause shows "ready" first). */
  screenCheck(room) {
    if (room.status === 'playing') return;
    const ok = (R) => R && R.status !== 'playing' && KEYS.every((k) => here(R.players?.[k]) && R.players[k].ready);
    if (ok(room) && !this.startTimer && (!this.game || this.game.finishedShown)) {
      this.startTimer = setTimeout(() => {
        this.startTimer = null;
        if (!this.disposed && !this.leaving && ok(this.room)) this.hostStartMatch().catch((e) => console.warn(e));
      }, 1500);
    } else if (!ok(room) && this.startTimer) {
      clearTimeout(this.startTimer); this.startTimer = null;
    }
  }

  /** Screen, every second: a phone that stays offline (closed, or out of signal) loses its seat after a while. */
  screenTick() {
    const room = this.room;
    if (!room || this.disposed || this.leaving) return;
    const now = performance.now();
    for (const k of KEYS) {
      const p = room.players?.[k];
      if (p && p.online === false) this.offSince[k] = this.offSince[k] || now;
      else delete this.offSince[k];
      // during a match the referee decides (the other player wins); the seat is freed afterwards
      if (this.offSince[k] && room.status !== 'playing' && now - this.offSince[k] > CONFIG.disconnectGraceSec * 1000) {
        delete this.offSince[k];
        this.tr.remove(this.path('players/' + k)).catch((e) => console.warn(e));
      }
    }
  }

  async confirmFreeSeat(k) {
    const p = this.room?.players?.[k];
    if (!p) return;
    const v = await modal(t('freeSeat'), `<p>${esc(t('freeSeatConfirm', p.name))}</p>`, [{ label: t('no'), value: 'no', cls: 'green' }, { label: t('yes'), value: 'yes', cls: 'red' }], { dismiss: 'no' });
    if (v !== 'yes' || this.room?.status === 'playing') return;
    try { await this.tr.remove(this.path('players/' + k)); } catch (e) { console.warn(e); }
  }

  async confirmClose() {
    const v = await modal(t('closeRoom'), `<p>${esc(t('closeRoomConfirm'))}</p>`, [{ label: t('no'), value: 'no', cls: 'green' }, { label: t('yes'), value: 'yes', cls: 'red' }], { dismiss: 'no' });
    if (v === 'yes') this.leave();
  }

  /** Screen: change arena / topic / level / timer between fights; the code stays the same. */
  async editSettings() {
    const S = { ...this.room.settings };
    const body = `
      <h3>${esc(t('arena'))}</h3>
      ${chips('arena', ARENAS.map((a) => ({ value: a.id, label: t(a.nameKey), extra: `<i style="--a1:${a.preview[0]};--a2:${a.preview[1]}"></i>` })), S.arena, 'arena-chips')}
      <h3>${esc(t('topic'))}</h3>
      ${chips('topic', TOPICS.map((x) => ({ value: x.id, label: t('t_' + x.id) })), S.topic)}
      <h3>${esc(t('level'))}</h3>
      ${chips('level', LEVELS.map((l) => ({ value: l, label: t('l_' + l) })), S.level)}
      <h3>${esc(t('roundTimer'))}</h3>
      ${chips('timer', [{ value: 'off', label: '∞ ' + t('timerOff') }, { value: 'on', label: `⏱ ${CONFIG.roundTimerSec} ${t('seconds')}` }], S.timer ? 'on' : 'off')}
      <h3>${esc(t('specialAttack'))}</h3>
      ${chips('specialAttack', [{ value: 'off', label: '🛡 ' + t('saWait') }, { value: 'on', label: '⚔ ' + t('saAttack') }], S.specialAttack ? 'on' : 'off')}`;
    const p = modal(t('roomSettings'), body, [{ label: '✔ ' + t('save'), value: 'save', cls: 'green' }, { label: t('back'), value: 'cancel', cls: 'ghost' }], { dismiss: 'cancel' });
    wireChips(document.querySelector('#modal-root .modal-wrap:last-child'), (g, v) => { if (g === 'timer' || g === 'specialAttack') S[g] = v === 'on'; else S[g] = v; });
    if ((await p) !== 'save' || this.disposed) return;
    try {
      // "attack during specials" off is stored as no key at all (works with older database rules)
      await this.tr.update(this.path('settings'), { arena: S.arena, topic: S.topic, level: S.level, timer: !!S.timer, specialAttack: S.specialAttack ? true : null });
      Object.assign(settings.setup, { arena: S.arena, topic: S.topic, level: S.level });
      settings.timer = !!S.timer;
      settings.specialAttack = !!S.specialAttack;
      saveSettings();
    } catch (e) {
      console.warn(e);
      modal(t('roomSettings'), `<p>${esc(deniedErr(e) && S.specialAttack ? t('errRulesSpecial') : errText(e))}</p>`, [{ label: t('close'), value: 1 }]);
    }
  }

  /** Screen: results → lobby (after a while, or on "Seterusnya"). */
  resultsShown() { clearTimeout(this.backTimer); this.backTimer = setTimeout(() => this.backToLobby(), 12000); }
  backToLobby() {
    clearTimeout(this.backTimer);
    if (!this.isScreen || this.disposed || this.leaving || this.room?.status === 'playing') return;
    this.dropGame();
    if (this.room?.status === 'over') this.tr.update(this.base, { status: 'lobby' }).catch((e) => console.warn(e));
    this.toLobby();
    if (this.room) this.screenCheck(this.room);
  }

  /** Phone: results → "Main Lagi": back to the lobby, ready for the next fight. */
  async readyAgain() {
    this.dropGame();
    this.toLobby();
    try { await this.tr.update(this.path('players/' + this.slot), { ready: true }); } catch (e) { console.warn(e); }
  }

  dropGame() {
    if (this.game) { this.game.destroy(); if (this.app.game === this.game) this.app.game = null; this.game = null; }
    if (this.view === 'game') this.view = null;
  }

  /** Host starts round 1 (or the next round for a rematch / the next fight on the big screen). */
  async hostStartMatch() {
    const room = this.room;
    if (!this.isHost || !room?.players?.p2 || !room.players.p1) return;
    const round = (room.match?.round || 0) + 1;
    const upd = { status: 'playing', match: { round, startAt: this.tr.serverNow() + 4200, state: null, outcomes: null } };
    if (this.screenRoom) upd.events = null; // the last fight's answers
    await this.tr.update(this.base, upd);
  }

  startGame() {
    clearTimeout(this.backTimer);
    clearTimeout(this.startTimer); this.startTimer = null;
    this.view = 'game';
    this.gameRound = this.room.match.round;
    this.game = new OnlineGame(this.app, this);
    this.app.endGame();
    this.app.game = this.game;
    this.game.start();
  }

  /** Leave the room (from lobby, results or the in-match "Keluar Bilik"). The big screen closes it. */
  async leave() {
    this.leaving = true;
    clearTimeout(this.startTimer); clearTimeout(this.backTimer);
    const tr = this.tr, room = this.room;
    try {
      if (!this.isScreen && this.game && !this.game.over && room?.status === 'playing') await this.game.forfeit();
      tr.cancelOnDisconnect(this.presencePath);
      if (this.isScreen) await tr.remove(this.base);
      else if (this.isController) await tr.remove(this.path('players/' + this.slot)); // the seat opens for the next player
      else {
        const opp = this.opp();
        const deleteRoom = !opp || opp.online === false || room?.status === 'over' && opp.left;
        if (deleteRoom || (room?.status === 'lobby' && this.isHost)) await tr.remove(this.base);
        else if (room?.status === 'lobby' && !this.isHost) await tr.remove(this.path('players/p2'));
        else await tr.update(this.path('players/' + this.slot), { online: false, left: true, ready: false });
      }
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
    clearTimeout(this.startTimer); clearTimeout(this.backTimer); clearTimeout(this.nameTimer);
    this.unsubs.forEach((u) => { try { u(); } catch (e) { /* ignore */ } });
    this.unsubs = [];
    if (this.game) { this.game.destroy(); if (this.app.game === this.game) this.app.game = null; this.game = null; }
  }
}

export function shareLink(code) {
  const u = new URL(location.href);
  u.search = '';
  u.hash = '';
  u.searchParams.set('room', code);
  if (wantedTransport() === 'local') u.searchParams.set('transport', 'local');
  return u.toString();
}
