// Layered sound effects synthesized with Web Audio. If assets/audio/<name>.mp3 is listed in
// assets/assets.json it is played instead. Player 1 pans left, Player 2 right.
import { getCtx, unlockAudio, bus, noise, tone, panner } from './engine.js';
import { hasAudio, audioUrl } from '../assets.js';

const SYNTH = {
  punch(t, o) {
    tone(t, 0.16, o, { freq: 160, freqEnd: 50, gain: 0.9 });
    noise(t, 0.09, o, { type: 'lowpass', freq: 2200, freqEnd: 400, gain: 0.7 });
    noise(t, 0.03, o, { type: 'highpass', freq: 3000, gain: 0.25 });
  },
  kick(t, o) {
    tone(t, 0.22, o, { freq: 120, freqEnd: 40, gain: 1.0 });
    noise(t, 0.12, o, { type: 'lowpass', freq: 1500, freqEnd: 250, gain: 0.8 });
    noise(t + 0.005, 0.05, o, { type: 'bandpass', freq: 2500, q: 2, gain: 0.3 });
  },
  whoosh(t, o, r = 1) {
    noise(t, 0.22 / r, o, { type: 'bandpass', freq: 500 * r, freqEnd: 2600 * r, q: 1.5, gain: 0.45, attack: 0.05 });
  },
  correct(t, o) {
    [1046.5, 1318.5, 1568].forEach((f, i) => tone(t + i * 0.06, 0.35, o, { type: 'triangle', freq: f, gain: 0.22 }));
    tone(t + 0.18, 0.5, o, { type: 'sine', freq: 2093, gain: 0.08 });
  },
  wrong(t, o) {
    tone(t, 0.32, o, { type: 'square', freq: 150, freqEnd: 95, gain: 0.16 });
    tone(t, 0.32, o, { type: 'sawtooth', freq: 154, freqEnd: 98, gain: 0.08 });
  },
  clash(t, o) {
    [523, 787, 1190, 1630, 2420].forEach((f, i) => tone(t, 0.6 - i * 0.07, o, { type: i % 2 ? 'square' : 'triangle', freq: f, gain: 0.12 }));
    noise(t, 0.2, o, { type: 'highpass', freq: 2500, gain: 0.4 });
    tone(t, 0.2, o, { freq: 140, freqEnd: 60, gain: 0.6 });
  },
  impactBig(t, o) {
    tone(t, 0.5, o, { freq: 110, freqEnd: 30, gain: 1.0 });
    noise(t, 0.35, o, { type: 'lowpass', freq: 3000, freqEnd: 200, gain: 0.9 });
    noise(t, 0.6, o, { type: 'bandpass', freq: 400, freqEnd: 80, q: 0.7, gain: 0.5 });
  },
  fire(t, o) {
    noise(t, 1.1, o, { type: 'lowpass', freq: 600, freqEnd: 2400, q: 1, gain: 0.8, attack: 0.08 });
    noise(t, 1.0, o, { type: 'bandpass', freq: 300, q: 0.8, gain: 0.6, attack: 0.05 });
    for (let i = 0; i < 10; i++) noise(t + Math.random() * 0.9, 0.03, o, { type: 'highpass', freq: 3000, gain: 0.3 });
  },
  thunder(t, o) {
    noise(t, 0.08, o, { type: 'highpass', freq: 1500, gain: 1.0 });
    noise(t, 1.8, o, { type: 'lowpass', freq: 1800, freqEnd: 90, q: 0.6, gain: 1.0, attack: 0.01 });
    tone(t, 1.2, o, { freq: 70, freqEnd: 30, gain: 0.7 });
  },
  rumble(t, o) { noise(t, 1.4, o, { type: 'lowpass', freq: 160, q: 0.7, gain: 0.8, attack: 0.4 }); },
  wind(t, o) { noise(t, 1.3, o, { type: 'bandpass', freq: 400, freqEnd: 1400, q: 3, gain: 0.5, attack: 0.3 }); },
  charge(t, o, r = 1) {
    tone(t, 0.9, o, { type: 'sawtooth', freq: 120 * r, freqEnd: 700 * r, gain: 0.12, attack: 0.1 });
    tone(t, 0.9, o, { type: 'sine', freq: 240 * r, freqEnd: 1400 * r, gain: 0.12, attack: 0.1 });
  },
  special(t, o) {
    noise(t, 0.5, o, { type: 'bandpass', freq: 400, freqEnd: 5000, q: 1.2, gain: 0.5, attack: 0.02 });
    [392, 523, 659, 784].forEach((f, i) => tone(t + 0.1 + i * 0.04, 0.6, o, { type: 'sawtooth', freq: f, gain: 0.07 }));
    tone(t + 0.1, 0.7, o, { type: 'square', freq: 196, gain: 0.08 });
  },
  cheer(t, o) {
    for (let i = 0; i < 9; i++) {
      const f = 500 + Math.random() * 1400;
      noise(t + Math.random() * 0.25, 1.4 + Math.random() * 0.6, o, { type: 'bandpass', freq: f, freqEnd: f * (0.8 + Math.random() * 0.5), q: 4, gain: 0.18, attack: 0.15 });
    }
  },
  gasp(t, o) {
    for (let i = 0; i < 5; i++) noise(t + Math.random() * 0.1, 0.45, o, { type: 'bandpass', freq: 900 + Math.random() * 600, freqEnd: 500, q: 5, gain: 0.25, attack: 0.04 });
  },
  ko(t, o) {
    SYNTH.impactBig(t, o);
    tone(t + 0.05, 1.4, o, { type: 'sawtooth', freq: 440, freqEnd: 55, gain: 0.18 });
    tone(t + 0.05, 1.6, o, { type: 'square', freq: 220, freqEnd: 40, gain: 0.1 });
  },
  victory(t, o) {
    const seq = [[523, 0], [659, 0.12], [784, 0.24], [1046, 0.36]];
    seq.forEach(([f, d]) => { tone(t + d, 0.25, o, { type: 'square', freq: f, gain: 0.1 }); tone(t + d, 0.25, o, { type: 'triangle', freq: f / 2, gain: 0.15 }); });
    [523, 659, 784, 1046].forEach((f) => tone(t + 0.5, 1.2, o, { type: 'triangle', freq: f, gain: 0.12, attack: 0.02 }));
    tone(t + 0.5, 1.2, o, { type: 'square', freq: 261, gain: 0.07 });
  },
  beep(t, o) { tone(t, 0.18, o, { type: 'square', freq: 660, gain: 0.12 }); },
  go(t, o) { tone(t, 0.5, o, { type: 'square', freq: 1320, gain: 0.12 }); tone(t, 0.5, o, { type: 'triangle', freq: 660, gain: 0.2 }); },
  click(t, o) { tone(t, 0.05, o, { type: 'triangle', freq: 900, freqEnd: 600, gain: 0.15 }); },
  ready(t, o) { [784, 1046, 1318, 1568].forEach((f, i) => tone(t + i * 0.05, 0.3, o, { type: 'sine', freq: f, gain: 0.14 })); },
  step(t, o) { noise(t, 0.05, o, { type: 'lowpass', freq: 600, gain: 0.25 }); },
  land(t, o) { tone(t, 0.15, o, { freq: 90, freqEnd: 40, gain: 0.5 }); noise(t, 0.12, o, { type: 'lowpass', freq: 800, gain: 0.4 }); },
};

const buffers = new Map();
async function loadBuffer(name) {
  if (buffers.has(name)) return buffers.get(name);
  const p = fetch(audioUrl(name)).then((r) => r.arrayBuffer()).then((b) => getCtx().decodeAudioData(b)).catch(() => null);
  buffers.set(name, p);
  return p;
}

export class Sfx {
  constructor() {
    this.enabled = true;
    this.only = null; // a Set of the only sound names allowed (a phone controller), or null for all
  }
  setEnabled(v) { this.enabled = v; }
  unlock() { unlockAudio(); }

  /** play(name, { pan, rate, delay, force }); force plays it even when `only` leaves it out */
  play(name, { pan = 0, rate = 1, delay = 0, force = false } = {}) {
    const ctx = getCtx();
    if (!this.enabled || !ctx || ctx.state !== 'running') return;
    if (this.only && !force && !this.only.has(name)) return;
    const t = ctx.currentTime + delay + 0.005;
    const out = panner(pan, bus.sfx);
    if (hasAudio(name)) {
      loadBuffer(name).then((buf) => {
        if (!buf) return SYNTH[name] && SYNTH[name](ctx.currentTime, out, rate);
        const src = ctx.createBufferSource(); src.buffer = buf; src.playbackRate.value = rate;
        src.connect(out); src.start(t);
      });
      return;
    }
    const fn = SYNTH[name];
    if (fn) fn(t, out, rate);
  }
}
