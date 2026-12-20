// Player panel: portrait, HP (with ghost bar), stats, energy segments, SPECIAL MOVE! button, question and
// 4 answer buttons. Uses pointerdown so two players can tap at exactly the same time.
import { CONFIG } from '../config.js';
import { t } from '../lang/index.js';
import { questionText } from '../questions/index.js';

const h = (tag, cls, html = '') => { const e = document.createElement(tag); if (cls) e.className = cls; if (html) e.innerHTML = html; return e; };

export class PlayerPanel {
  /**
   * @param el container element
   * @param index 0 = Player 1, 1 = Player 2
   * @param opts { onAnswer(index, correct, q), onSpecial(index), isCpu, online }
   */
  constructor(el, index, opts = {}) {
    this.el = el; this.index = index; this.opts = opts;
    this.isCpu = !!opts.isCpu;
    this.question = null;
    this.lockedUntil = 0; this.hardLock = false;
    this.energy = 0; this.hp = CONFIG.maxHp; this.ghostHp = CONFIG.maxHp;
    this.scoreShown = 0; this.scoreTarget = 0;
    this.build();
  }

  build() {
    const el = this.el;
    el.innerHTML = '';
    el.classList.add('panel');
    el.classList.toggle('p2', this.index === 1);
    el.classList.toggle('cpu', this.isCpu);
    const head = h('div', 'pn-head');
    this.portrait = h('img', 'pn-portrait'); this.portrait.alt = '';
    const id = h('div', 'pn-id');
    this.nameEl = h('div', 'pn-name'); this.hpText = h('div', 'pn-hptext', '100%');
    id.append(this.nameEl, this.hpText);
    head.append(this.portrait, id);
    const hp = h('div', 'pn-hp');
    this.hpGhost = h('i', 'ghost'); this.hpFill = h('i', 'fill');
    hp.append(this.hpGhost, this.hpFill);
    const row1 = h('div', 'pn-row');
    this.statsEl = h('span', 'pn-stats'); this.statusEl = h('span', 'pn-status');
    row1.append(this.statsEl, this.statusEl);
    const row2 = h('div', 'pn-row small');
    this.energyLabel = h('span', 'pn-elabel');
    this.energyText = h('span', 'pn-etext');
    row2.append(this.energyLabel, this.energyText);
    const bar = h('div', 'pn-energy');
    this.segs = [];
    for (let i = 0; i < CONFIG.energySegments; i++) { const s = h('i'); bar.append(s); this.segs.push(s); }
    this.specialBtn = h('button', 'pn-special');
    this.specialBtn.type = 'button';
    const row3 = h('div', 'pn-row small pn-qrow');
    this.qNum = h('span', 'pn-qnum'); this.scoreEl = h('span', 'pn-score');
    row3.append(this.qNum, this.scoreEl);
    this.qEl = h('div', 'pn-question');
    const ans = h('div', 'pn-answers');
    this.defendEl = h('div', 'pn-defend'); // over the answers while the other player's special plays
    ans.append(this.defendEl);
    this.btns = [];
    for (let i = 0; i < 4; i++) {
      const b = h('button', 'pn-ans'); b.type = 'button';
      b.addEventListener('pointerdown', (e) => { e.preventDefault(); if (!this.isCpu) this.pressOption(i); });
      ans.append(b); this.btns.push(b);
    }
    this.specialBtn.addEventListener('pointerdown', (e) => { e.preventDefault(); if (!this.isCpu) this.pressSpecial(); });
    el.append(head, hp, row1, row2, bar, this.specialBtn, row3, this.qEl, ans);
    this.stats = { correct: 0, hits: 0, streak: 0, score: 0 };
    this.refreshText();
    this.setHp(CONFIG.maxHp, true);
    this.setEnergy(0, 0);
  }

  setFighter(def, name, portrait) {
    this.def = def;
    this.el.style.setProperty('--fc', def.color);
    this.el.style.setProperty('--fc2', def.color2);
    this.portrait.src = portrait || '';
    this.name = name;
    this.nameEl.textContent = name;
  }

  refreshText() {
    this.statsEl.textContent = t('correctHits', this.stats.correct, this.stats.hits);
    this.energyLabel.textContent = t('specialEnergy');
    this.specialBtn.textContent = t('specialBtn');
    this.setStatus(this.status || 'answering');
    this.defendEl.textContent = t('defendMsg');
    this.qNum.textContent = `${t('question')} #${this.question ? this.question.number : 0}`;
    this.scoreEl.innerHTML = `${t('score')} <b>${Math.round(this.scoreShown)}</b>`;
    if (this.question) this.qEl.textContent = questionText(this.question);
    this._energyText();
  }

  setStatus(s) {
    this.status = s;
    this.statusEl.textContent = s === 'special' ? t('specialActive') : s === 'locked' || s === 'defend' ? t('locked') : t('answering');
    this.statusEl.classList.toggle('special', s === 'special');
  }

  // ---- question flow ----
  showQuestion(q) {
    this.question = q;
    this.qEl.textContent = questionText(q);
    this.qEl.classList.remove('slide'); void this.qEl.offsetWidth; this.qEl.classList.add('slide');
    this.qNum.textContent = `${t('question')} #${q.number}`;
    q.options.forEach((v, i) => {
      const b = this.btns[i];
      b.textContent = v;
      b.className = 'pn-ans';
      b.style.fontSize = String(v).length > 3 ? '0.85em' : '';
    });
    this._updateLockVisual();
  }

  isLocked() { return this.hardLock || performance.now() < this.lockedUntil || !this.question || this.answered; }

  pressOption(i) {
    if (this.isLocked()) return;
    const q = this.question;
    const correct = q.options[i] === q.answer;
    const b = this.btns[i];
    this.answered = true;
    b.classList.add(correct ? 'right' : 'wrong', 'pressed');
    if (correct) {
      const sp = document.createElement('span'); sp.className = 'sparkle'; b.append(sp);
    } else {
      const ci = q.options.indexOf(q.answer);
      this.btns[ci].classList.add('show-right');
      this.lockFor(CONFIG.wrongLockoutMs);
    }
    this.opts.onAnswer && this.opts.onAnswer(this.index, correct, q);
    setTimeout(() => { this.answered = false; this.opts.nextQuestion && this.opts.nextQuestion(this.index); }, correct ? 320 : CONFIG.wrongLockoutMs);
  }

  lockFor(ms) {
    this.lockedUntil = Math.max(this.lockedUntil, performance.now() + ms);
    this._updateLockVisual();
    setTimeout(() => this._updateLockVisual(), ms + 20);
  }
  setHardLock(on, status) {
    this.hardLock = on;
    if (status) this.setStatus(status);
    else if (!on) this.setStatus('answering');
    this._updateLockVisual();
  }
  _updateLockVisual() {
    const locked = this.hardLock || performance.now() < this.lockedUntil;
    this.el.classList.toggle('locked', locked);
    this.el.classList.toggle('dimmed', this.hardLock && this.status === 'special');
    this.el.classList.toggle('defend', this.hardLock && this.status === 'defend');
  }

  // ---- special ----
  get specialReady() { return this.energy >= 100 && !this.hardLock; }
  pressSpecial() {
    if (!this.specialReady) return;
    this.specialBtn.classList.add('pressed');
    setTimeout(() => this.specialBtn.classList.remove('pressed'), 150);
    this.opts.onSpecial && this.opts.onSpecial(this.index);
  }

  // ---- stats ----
  setStats(p) {
    this.stats = { correct: p.correct, hits: p.hits, streak: p.streak, score: p.score };
    this.statsEl.textContent = t('correctHits', p.correct, p.hits);
    this.scoreTarget = p.score;
    this.setEnergy(p.energy, p.streak);
  }
  setEnergy(energy, streak) {
    this.energy = energy; this.streak = streak;
    const lit = Math.round((energy / 100) * CONFIG.energySegments);
    this.segs.forEach((s, i) => s.classList.toggle('on', i < lit));
    const ready = energy >= 100;
    this.specialBtn.classList.toggle('ready', ready);
    this.el.classList.toggle('special-ready', ready);
    this._energyText();
  }
  _energyText() {
    const st = this.streak || 0;
    const size = Math.min(1.8, 1 + st * 0.12);
    this.energyText.innerHTML = `${Math.round(this.energy || 0)}% · <span class="flame" style="--fs:${size}">🔥</span>×${st}`;
    this.energyText.classList.toggle('hot', st >= 3);
  }
  setHp(hp, instant = false) {
    this.hp = hp;
    const pct = Math.max(0, hp / CONFIG.maxHp * 100);
    this.hpFill.style.width = pct + '%';
    this.hpFill.style.background = pct > 60 ? 'linear-gradient(90deg,#3ddc6a,#8dff7a)' : pct > 30 ? 'linear-gradient(90deg,#f5c400,#ffe45c)' : 'linear-gradient(90deg,#e8323a,#ff6a5a)';
    this.hpText.textContent = Math.round(pct) + '%';
    if (instant) { this.ghostHp = hp; this.hpGhost.style.width = pct + '%'; }
    else { this.hpGhostDelay = 0.45; }
    this.el.classList.remove('hit'); void this.el.offsetWidth; if (!instant) this.el.classList.add('hit');
  }

  /** Per-frame UI animation (ghost HP bar draining, score counting up). */
  update(dt) {
    if (this.ghostHp > this.hp) {
      if (this.hpGhostDelay > 0) this.hpGhostDelay -= dt;
      else {
        this.ghostHp = Math.max(this.hp, this.ghostHp - dt * 30);
        this.hpGhost.style.width = (this.ghostHp / CONFIG.maxHp * 100) + '%';
      }
    } else if (this.ghostHp < this.hp) { this.ghostHp = this.hp; this.hpGhost.style.width = (this.hp / CONFIG.maxHp * 100) + '%'; }
    if (this.scoreShown !== this.scoreTarget) {
      this.scoreShown = this.scoreShown < this.scoreTarget ? Math.min(this.scoreTarget, this.scoreShown + dt * 60) : this.scoreTarget;
      this.scoreEl.innerHTML = `${t('score')} <b class="bump">${Math.round(this.scoreShown)}</b>`;
    }
    if (this.lockedUntil && performance.now() >= this.lockedUntil && this.el.classList.contains('locked') && !this.hardLock) this._updateLockVisual();
  }

  reset() {
    this.question = null; this.lockedUntil = 0; this.hardLock = false; this.answered = false;
    this.scoreShown = 0; this.scoreTarget = 0;
    this.stats = { correct: 0, hits: 0, streak: 0, score: 0 };
    this.setHp(CONFIG.maxHp, true); this.setEnergy(0, 0);
    this.setStatus('answering');
    this.refreshText();
    this._updateLockVisual();
  }
}
