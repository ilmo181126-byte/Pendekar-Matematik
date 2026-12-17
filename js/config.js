// Every tunable number in one place.
export const CONFIG = {
  version: '1.0.0',

  // ---- Match rules ----
  maxHp: 100,
  hitDamage: 10,
  specialDamage: 20,
  energyPerCorrect: 20,       // percent; 5 correct = full
  energySegments: 5,
  scorePerCorrect: 10,
  clashWindowMs: 1000,        // both correct within this window = clash
  wrongLockoutMs: 1500,
  roundTimerSec: 90,          // used when the round timer (∞ button) is on
  lowHpPercent: 30,           // music speeds up below this

  // ---- CPU player (per level: answer time range in ms and accuracy) ----
  cpu: {
    mudah:     { minMs: 3200, maxMs: 6000, accuracy: 0.70 },
    sederhana: { minMs: 2400, maxMs: 4600, accuracy: 0.80 },
    sukar:     { minMs: 1700, maxMs: 3400, accuracy: 0.88 },
  },

  // ---- Questions ----
  historySize: 5,             // no repeats of the last N questions
  optionCount: 4,

  // ---- Online ----
  roomCodeLength: 6,
  roomCodeChars: 'ABCDEFGHJKMNPQRSTUVWXYZ23456789', // no 0/O, 1/I/L
  disconnectGraceSec: 20,

  // ---- Presentation timings (seconds) ----
  hitStopFrames: 5,
  dashTime: 0.22,
  knockdownLieTime: 1.0,
  koSlowMo: 0.25,
  koSlowMoTime: 2.2,
  announceTime: 1.6,

  // ---- Camera ----
  camera: {
    fov: 38,
    distance: 9.2,
    height: 3.1,
    lookHeight: 1.05,
    driftAmount: 0.25,
    driftSpeed: 0.18,
    joystickYawMax: 1.2,      // radians
    joystickPitchMax: 0.35,
    shakeDecay: 6,
  },

  // ---- Graphics quality presets ----
  quality: {
    tinggi:    { pixelRatio: 2,    shadows: true,  shadowMap: 2048, bloom: true,  grade: true,  particles: 1.0, crowd: 160, grass: 3200, outline: true },
    sederhana: { pixelRatio: 1.5,  shadows: true,  shadowMap: 1024, bloom: false, grade: true,  particles: 0.6, crowd: 100, grass: 1600, outline: true },
    rendah:    { pixelRatio: 1,    shadows: false, shadowMap: 512,  bloom: false, grade: false, particles: 0.3, crowd: 50,  grass: 500,  outline: false },
  },
  autoQuality: { sampleSec: 4, minFps: 45, warmupSec: 1.5 },
  maxPixelRatio: 2,

  // ---- Particle pools ----
  particles: { additiveMax: 1400, normalMax: 900 },

  // ---- Fighter layout ----
  fighterStartX: 1.45,        // each fighter stands at ±x
  fighterScale: 1.0,
  fighterTurn: 0.42,          // radians each fighter turns toward the camera (3/4 view)
  onlineGraceMs: 350,         // host waits this long past the clash window for late network events
};
