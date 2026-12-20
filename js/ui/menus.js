// Menu screens: title, settings, how-to, match setup, character select, pause and results.
import { t, getLang } from '../lang/index.js';
import { settings, saveSettings } from '../settings.js';
import { ROSTER, getFighterDef } from '../fighters/roster.js';
import { ARENAS } from '../arenas/index.js';
import { TOPICS, LEVELS } from '../questions/index.js';
import { getPortrait } from '../fighters/portrait.js';
import { CONFIG } from '../config.js';
import { showScreen, modal, chips, wireChips, esc, $ } from './dom.js';

export function titleScreen(app) {
  const el = showScreen(`
    <div class="corner-btns">
      <button type="button" class="round-btn" data-act="howto" aria-label="${esc(t('howTo'))}">?</button>
      <button type="button" class="round-btn pill" data-act="settings">⚙ ${esc(t('settings'))}</button>
    </div>
    <div class="logo">
      <h1><span>Pendekar</span><span>Matematik</span><i class="shine"></i></h1>
      <p>${esc(t('tagline'))}</p>
    </div>
    <div class="title-buttons">
      <button type="button" class="btn" data-act="local">👥 ${esc(t('onePlayerDevice'))}</button>
      <button type="button" class="btn blue" data-act="online">🌐 ${esc(t('online'))}</button>
    </div>`, 'title-screen');
  el.addEventListener('click', (e) => {
    const a = e.target.closest('[data-act]')?.dataset.act;
    if (a === 'local') app.openSetup('local');
    if (a === 'online') app.openOnline();
    if (a === 'settings') settingsModal(app);
    if (a === 'howto') howToModal();
  });
}

/** Settings: how to play, the game rules (attack during specials, round timer), then display and sound. */
export function settingsModal(app) {
  const q = settings.quality;
  const toggle = (k, label) => `<div class="set-row"><span>${esc(label)}</span><button type="button" class="toggle ${settings[k] ? 'on' : ''}" data-k="${k}" aria-label="${esc(label)}" aria-pressed="${settings[k] ? 'true' : 'false'}"></button></div>`;
  const saHint = () => t(settings.specialAttack ? 'specialAttackOnHint' : 'specialAttackOffHint');
  const body = `
    <button type="button" class="btn small set-howto" data-act="howto">❓ ${esc(t('howTo'))}</button>
    <h3>${esc(t('secGame'))}</h3>
    ${toggle('specialAttack', t('specialAttack'))}
    <div class="set-hint" data-hint="specialAttack">${esc(saHint())}</div>
    <div class="set-row"><span>${esc(t('roundTimer'))}</span>${chips('timer', [{ value: 'off', label: '∞ ' + t('timerOff') }, { value: 'on', label: `⏱ ${CONFIG.roundTimerSec} ${t('seconds')}` }], settings.timer ? 'on' : 'off')}</div>
    <div class="set-hint">${esc(t('onlineRulesHint'))}</div>
    <h3>${esc(t('secDisplay'))}</h3>
    <div class="set-row"><span>${esc(t('language'))}</span>${chips('lang', [{ value: 'bm', label: 'BM' }, { value: 'en', label: 'EN' }], getLang())}</div>
    <div class="set-row"><span>${esc(t('graphics'))}</span>${chips('quality', [{ value: 'auto', label: t('qAuto') }, { value: 'tinggi', label: t('qTinggi') }, { value: 'sederhana', label: t('qSederhana') }, { value: 'rendah', label: t('qRendah') }], q)}</div>
    ${toggle('music', t('music'))}
    ${toggle('sound', t('sound'))}
    ${toggle('vibration', t('vibration'))}
    <div class="msg" style="font-size:12px">v${CONFIG.version}</div>`;
  const p = modal('⚙ ' + t('settings'), body, [{ label: t('close'), value: true }], { dismiss: true });
  const root = document.querySelector('#modal-root .modal-wrap:last-child');
  root.querySelector('[data-act="howto"]').addEventListener('click', () => howToModal());
  wireChips(root, (g, v) => {
    if (g === 'lang') { app.setLanguage(v); }
    if (g === 'quality') { settings.quality = v; app.gr.setQuality(v); saveSettings(); }
    if (g === 'timer') { settings.timer = v === 'on'; saveSettings(); }
  });
  root.querySelectorAll('.toggle').forEach((b) => b.addEventListener('click', () => {
    const k = b.dataset.k;
    settings[k] = !settings[k];
    b.classList.toggle('on', settings[k]);
    b.setAttribute('aria-pressed', settings[k] ? 'true' : 'false');
    saveSettings();
    if (k === 'music' || k === 'sound') app.applyAudioSettings();
    if (k === 'vibration' && settings[k]) app.vibrate(40);
    if (k === 'specialAttack') root.querySelector('[data-hint="specialAttack"]').textContent = saHint();
  }));
  return p.then(() => app.refreshScreen && app.refreshScreen());
}

export function howToModal() {
  const lines = t('howToBody');
  return modal(t('howTo'), `<ol>${lines.map((l) => `<li>${esc(l)}</li>`).join('')}</ol>`, [{ label: t('close'), value: true }], { dismiss: true });
}

const fighterPickHtml = (id, i) => {
  const d = getFighterDef(id);
  return `<button type="button" class="fighter-pick" data-pick="${i}" style="--fc:${d.color};--fc2:${d.color2}">
    <img src="${getPortrait(d.id)}" alt=""><span>${esc(t(d.nameKey))}</span><small>${esc(t('chooseFighter'))} ▸</small></button>`;
};

/**
 * Match setup. mode 'local' (two players / CPU), 'host' (online host: no P2 fields) or 'screen'
 * (a big-screen room: both seats are filled by phones). Resolves through app.startLocal(),
 * app.hostCreate() or app.screenCreate().
 */
export function setupScreen(app, mode = 'local') {
  const s = settings.setup;
  const render = () => {
    const playersHtml = mode === 'local' ? `
      <div class="players-row">
        <div class="player-box"><span class="lbl">${esc(t('player1'))}</span>
          <input type="text" maxlength="12" data-name="0" placeholder="${esc(t('player1'))}" value="${esc(s.p1.name)}">
          ${fighterPickHtml(s.p1.fighter, 0)}</div>
        <div class="player-box p2"><span class="lbl">${esc(t('player2'))}</span>
          ${chips('p2type', [{ value: 'friend', label: t('friend') }, { value: 'cpu', label: t('computer') }], s.p2.cpu ? 'cpu' : 'friend')}
          <input type="text" maxlength="12" data-name="1" placeholder="${esc(s.p2.cpu ? t('computer') : t('player2'))}" value="${esc(s.p2.cpu ? '' : s.p2.name)}" ${s.p2.cpu ? 'disabled' : ''}>
          ${fighterPickHtml(s.p2.fighter, 1)}</div>
      </div>` : '';
    const el = showScreen(`
      <div class="card glass">
        <h2>${esc(mode === 'host' ? t('createRoom') : mode === 'screen' ? '📺 ' + t('bigScreen') : t('matchSetup'))}</h2>
        ${mode === 'screen' ? `<div class="msg">${esc(t('bigScreenDesc'))}</div>` : ''}
        ${playersHtml}
        <h3>${esc(t('arena'))}</h3>
        ${chips('arena', ARENAS.map((a) => ({ value: a.id, label: t(a.nameKey), extra: `<i style="--a1:${a.preview[0]};--a2:${a.preview[1]}"></i>` })), s.arena, 'arena-chips')}
        <h3>${esc(t('topic'))}</h3>
        ${chips('topic', TOPICS.map((x) => ({ value: x.id, label: t('t_' + x.id) })), s.topic)}
        <h3>${esc(t('level'))}</h3>
        ${chips('level', LEVELS.map((l) => ({ value: l, label: t('l_' + l) })), s.level)}
        <h3>${esc(t('roundTimer'))}</h3>
        ${chips('timer', [{ value: 'off', label: '∞ ' + t('timerOff') }, { value: 'on', label: `⏱ ${CONFIG.roundTimerSec} ${t('seconds')}` }], settings.timer ? 'on' : 'off')}
      </div>
      <div class="setup-actions">
        <button type="button" class="btn ghost" data-act="back">◀ ${esc(t('back'))}</button>
        <button type="button" class="btn green" data-act="go">${esc(mode === 'local' ? t('start') : t('createRoom'))} ▶</button>
      </div>`, 'scrim');
    wireChips(el, (g, v) => {
      if (g === 'arena') { s.arena = v; app.previewArena(v); }
      if (g === 'topic') s.topic = v;
      if (g === 'level') s.level = v;
      if (g === 'timer') settings.timer = v === 'on';
      if (g === 'p2type') { s.p2.cpu = v === 'cpu'; saveSettings(); render(); return; }
      saveSettings();
    });
    el.querySelectorAll('input[data-name]').forEach((inp) => inp.addEventListener('input', () => {
      s[inp.dataset.name === '0' ? 'p1' : 'p2'].name = inp.value.trim().slice(0, 12);
      saveSettings();
    }));
    el.querySelectorAll('[data-pick]').forEach((b) => b.addEventListener('click', async () => {
      const i = +b.dataset.pick;
      const key = i === 0 ? 'p1' : 'p2';
      const id = await app.selectFighter(i, s[key].fighter);
      s[key].fighter = id; saveSettings();
      app.showSetupScene();
      render();
    }));
    el.querySelector('[data-act="back"]').addEventListener('click', () => app.goTitle());
    el.querySelector('[data-act="go"]').addEventListener('click', () => {
      saveSettings();
      if (mode === 'host') app.hostCreate();
      else if (mode === 'screen') app.screenCreate();
      else app.startLocal();
    });
  };
  render();
}

/** Character select over the 3D turntable. Resolves the chosen fighter id. */
export function selectScreen(app, playerIndex, currentId) {
  return new Promise((resolve) => {
    let cur = currentId;
    const pc = playerIndex === 0 ? 'var(--p1)' : 'var(--p2)';
    const render = () => {
      const d = getFighterDef(cur);
      const el = showScreen(`
        <div class="select-head"><h2>${esc(t('chooseFighter'))}</h2><div class="who" style="--pc:${pc}">${esc(playerIndex === 0 ? t('player1') : playerIndex === 1 ? t('player2') : t('you'))}</div></div>
        <div class="select-info glass" style="--fc:${d.color};--fc2:${d.color2}">
          <div class="fname">${esc(t(d.nameKey))}</div>
          <div class="fdesc">${esc(t(d.descKey))}</div>
          <div class="fspecial">⚡ ${esc(d.specialName)}</div>
          <div class="select-cards">${ROSTER.map((f) => `<button type="button" data-id="${f.id}" class="${f.id === cur ? 'sel' : ''}" style="--fc:${f.color};--fc2:${f.color2}" aria-label="${esc(t(f.nameKey))}"><img src="${getPortrait(f.id)}" alt=""></button>`).join('')}</div>
          <div class="select-actions">
            <button type="button" class="btn small ghost" data-act="preview">▶ ${esc(d.specialName)}</button>
            <button type="button" class="btn small green" data-act="ok">✔ ${esc(t('ready'))}</button>
          </div>
        </div>`, 'select-screen');
      el.querySelectorAll('[data-id]').forEach((b) => b.addEventListener('click', () => { cur = b.dataset.id; app.turntable(cur); render(); }));
      el.querySelector('[data-act="preview"]').addEventListener('click', () => app.previewSpecial());
      el.querySelector('[data-act="ok"]').addEventListener('click', () => resolve(cur));
    };
    app.turntable(cur);
    render();
  });
}

export function pauseModal(app, { online = false } = {}) {
  if (online) {
    return modal(t('leaveRoom'), `<p>${esc(t('leaveConfirm'))}</p>`, [{ label: t('no'), value: 'no', cls: 'green' }, { label: t('yes'), value: 'leave', cls: 'red' }], { dismiss: 'no' });
  }
  return modal(t('paused'), '', [
    { label: '▶ ' + t('resume'), value: 'resume', cls: 'green' },
    { label: '↻ ' + t('restart'), value: 'restart' },
    { label: '⌂ ' + t('mainMenu'), value: 'menu', cls: 'ghost' },
  ], { dismiss: 'resume' });
}

/**
 * Results with stats per player. data: { names:[a,b], players:[stats,stats], winner, online, waiting,
 * screen (the big screen: only "Next"), controller + me (a phone in a big-screen room) }
 */
export function resultsScreen(app, data) {
  const acc = (p) => { const n = p.correct + p.wrong; return n ? Math.round((p.correct / n) * 100) + '%' : '0%'; };
  const [a, b] = data.players;
  const title = data.winner === 'draw' ? t('draw') : data.controller && data.winner === data.me ? t('youWin') : t('wins', data.names[data.winner]);
  const row = (label, va, vb, higherWins = true) => {
    const na = parseFloat(va), nb = parseFloat(vb);
    const wa = higherWins ? na > nb : na < nb, wb = higherWins ? nb > na : nb < na;
    return `<tr><td>${esc(label)}</td><td class="${wa ? 'win' : ''}">${esc(va)}</td><td class="${wb ? 'win' : ''}">${esc(vb)}</td></tr>`;
  };
  const el = showScreen(`
    <div class="results-card glass">
      <h2>🏆 ${esc(title)}</h2>
      <table class="res-table">
        <thead><tr><th></th><th class="p1">${esc(data.names[0])}</th><th class="p2">${esc(data.names[1])}</th></tr></thead>
        <tbody>
          ${row(t('score'), a.score, b.score)}
          ${row(t('st_correct'), a.correct, b.correct)}
          ${row(t('st_wrong'), a.wrong, b.wrong, false)}
          ${row(t('st_accuracy'), acc(a), acc(b))}
          ${row(t('st_streak'), a.bestStreak, b.bestStreak)}
          ${row(t('st_specials'), a.specials, b.specials)}
        </tbody>
      </table>
      <div class="msg" data-msg>${data.waiting ? esc(t('rematchWait')) : ''}</div>
      <div class="results-actions">
        ${data.screen ? '' : `<button type="button" class="btn ghost" data-act="menu">${data.controller ? '🚪 ' + esc(t('leaveRoom')) : '⌂ ' + esc(t('mainMenu'))}</button>`}
        <button type="button" class="btn green" data-act="again">${data.screen ? '⏭ ' + esc(t('next')) : '↻ ' + esc(t('playAgain'))}</button>
      </div>
    </div>`, 'results-screen');
  el.querySelector('[data-act="menu"]')?.addEventListener('click', () => app.resultsMenu());
  el.querySelector('[data-act="again"]').addEventListener('click', (e) => { e.currentTarget.disabled = data.online; app.playAgain(); });
  return el;
}
export const setResultsMsg = (txt) => { const m = $('[data-msg]'); if (m) m.textContent = txt; };
