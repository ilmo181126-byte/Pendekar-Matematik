// Looping gendang silat-style beat (gendang ibu + anak, gong, kesi), scheduled ahead with Web Audio.
// Speeds up when a fighter drops below 30% HP. assets/audio/music.mp3 replaces it if listed in assets.json.
import { getCtx, bus, noise, tone } from './engine.js';
import { hasAudio, audioUrl } from '../assets.js';

// 16 steps per bar, 2 bars. D = dung (low open), T = tak (slap), d = soft low, t = soft slap, . = rest
const IBU = 'D..tD.t.D..tD.tt' + 'D..tD.t.D.D.tD.t';
const ANAK = '.T.T..T..T.T.TT.' + '.T.T..T..T.TT.TT';
const KESI = 'x.x.x.x.x.x.x.x.' + 'x.x.x.x.x.x.xxxx';

export class Music {
  constructor() {
    this.enabled = true; this.playing = false;
    this.bpm = 108; this.targetBpm = 108;
    this.step = 0; this.nextTime = 0; this.timer = null;
    this.mp3 = null;
  }
  setEnabled(v) { this.enabled = v; if (!v) this.stop(); }
  setIntense(on) { this.targetBpm = on ? 138 : 108; }

  start() {
    const ctx = getCtx();
    if (!this.enabled || !ctx || this.playing) return;
    this.playing = true;
    if (hasAudio('music')) { this._startMp3(ctx); return; }
    this.step = 0; this.nextTime = ctx.currentTime + 0.1;
    this.timer = setInterval(() => this._schedule(), 25);
  }
  stop() {
    this.playing = false;
    if (this.timer) { clearInterval(this.timer); this.timer = null; }
    if (this.mp3src) { try { this.mp3src.stop(); } catch (e) { /* already stopped */ } this.mp3src = null; }
  }

  async _startMp3(ctx) {
    try {
      if (!this.mp3) this.mp3 = await fetch(audioUrl('music')).then((r) => r.arrayBuffer()).then((b) => ctx.decodeAudioData(b));
      if (!this.playing) return;
      const src = ctx.createBufferSource(); src.buffer = this.mp3; src.loop = true;
      src.playbackRate.value = this.targetBpm / 108;
      src.connect(bus.music); src.start();
      this.mp3src = src;
    } catch (e) { this.playing = false; }
  }

  _schedule() {
    const ctx = getCtx();
    if (!ctx) return;
    if (this.mp3src) { this.mp3src.playbackRate.value += (this.targetBpm / 108 - this.mp3src.playbackRate.value) * 0.05; return; }
    this.bpm += (this.targetBpm - this.bpm) * 0.02;
    const stepDur = 60 / this.bpm / 4;
    while (this.nextTime < ctx.currentTime + 0.12) {
      this._play(this.step, this.nextTime);
      this.nextTime += stepDur * (this.step % 2 ? 0.92 : 1.08); // a little swing
      this.step = (this.step + 1) % 32;
    }
  }

  _play(s, t) {
    const o = bus.music;
    const i = IBU[s], a = ANAK[s], k = KESI[s];
    if (i === 'D') { tone(t, 0.35, o, { freq: 95, freqEnd: 58, gain: 0.9 }); noise(t, 0.05, o, { type: 'lowpass', freq: 400, gain: 0.3 }); }
    if (i === 't') { noise(t, 0.06, o, { type: 'bandpass', freq: 900, q: 1.5, gain: 0.3 }); tone(t, 0.08, o, { freq: 220, freqEnd: 160, gain: 0.25 }); }
    if (a === 'T') { noise(t, 0.05, o, { type: 'bandpass', freq: 2200, q: 1.2, gain: 0.35 }); tone(t, 0.06, o, { freq: 340, freqEnd: 260, gain: 0.2 }); }
    if (k === 'x') noise(t, 0.035, o, { type: 'highpass', freq: 7000, gain: 0.07 });
    if (s === 0) {
      // gong agung
      [98, 196.5, 294, 392.5].forEach((f, n) => tone(t, 2.4 - n * 0.4, o, { type: 'sine', freq: f, gain: 0.22 / (n + 1), attack: 0.01 }));
    }
    if (s === 16) tone(t, 1.0, o, { type: 'sine', freq: 330, gain: 0.08 }); // canang
  }
}
