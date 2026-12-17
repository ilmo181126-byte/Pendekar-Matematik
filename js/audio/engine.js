// Shared Web Audio context, master buses and small synthesis helpers.
let ctx = null;
export const bus = { master: null, sfx: null, music: null };
let noiseBuf = null;

export function getCtx() { return ctx; }

/** Create (or resume) the AudioContext. Call from a user gesture. */
export function unlockAudio() {
  if (!ctx) {
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return null;
    ctx = new AC();
    bus.master = ctx.createGain(); bus.master.gain.value = 0.9;
    const comp = ctx.createDynamicsCompressor();
    comp.threshold.value = -14; comp.knee.value = 10; comp.ratio.value = 4;
    bus.master.connect(comp).connect(ctx.destination);
    bus.sfx = ctx.createGain(); bus.sfx.connect(bus.master);
    bus.music = ctx.createGain(); bus.music.gain.value = 0.55; bus.music.connect(bus.master);
    noiseBuf = ctx.createBuffer(1, ctx.sampleRate * 2, ctx.sampleRate);
    const d = noiseBuf.getChannelData(0);
    for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
  }
  if (ctx.state === 'suspended') ctx.resume();
  return ctx;
}

export function noise(t, dur, out, { type = 'bandpass', freq = 1000, q = 1, gain = 0.5, attack = 0.002, freqEnd = null, rate = 1 } = {}) {
  const src = ctx.createBufferSource();
  src.buffer = noiseBuf; src.playbackRate.value = rate;
  const f = ctx.createBiquadFilter();
  f.type = type; f.frequency.setValueAtTime(freq, t); f.Q.value = q;
  if (freqEnd) f.frequency.exponentialRampToValueAtTime(freqEnd, t + dur);
  const g = env(t, dur, gain, attack);
  src.connect(f).connect(g).connect(out);
  src.start(t, Math.random() * 1.5); src.stop(t + dur + 0.05);
  return g;
}

export function tone(t, dur, out, { type = 'sine', freq = 440, freqEnd = null, gain = 0.3, attack = 0.005, detune = 0 } = {}) {
  const o = ctx.createOscillator();
  o.type = type; o.frequency.setValueAtTime(freq, t); o.detune.value = detune;
  if (freqEnd) o.frequency.exponentialRampToValueAtTime(Math.max(1, freqEnd), t + dur);
  const g = env(t, dur, gain, attack);
  o.connect(g).connect(out);
  o.start(t); o.stop(t + dur + 0.05);
  return g;
}

export function env(t, dur, peak, attack = 0.005) {
  const g = ctx.createGain();
  g.gain.setValueAtTime(0.0001, t);
  g.gain.exponentialRampToValueAtTime(Math.max(0.0002, peak), t + attack);
  g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  return g;
}

export function panner(pan, out) {
  if (!ctx.createStereoPanner) return out;
  const p = ctx.createStereoPanner();
  p.pan.value = pan; p.connect(out);
  return p;
}
