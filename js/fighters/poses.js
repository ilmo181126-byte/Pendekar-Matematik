// Joint poses (Euler radians). Characters face +z; "L" is the character's left (+x).
// Arms hang along -y: negative x-rotation swings an arm/leg forward; positive knee x bends the shin back.
// `ofs` moves the hips [x, y, z]; `yaw` twists the whole body; `tilt` rolls it.

export const JOINTS = ['spine', 'neck', 'head', 'shL', 'elL', 'haL', 'shR', 'elR', 'haR', 'thL', 'knL', 'ftL', 'thR', 'knR', 'ftR'];

export const GUARD = {
  spine: [0.14, -0.3, 0], neck: [0, 0.1, 0], head: [-0.06, 0.18, 0],
  shL: [-1.05, 0.1, 0.32], elL: [-1.25, 0, 0], haL: [0.2, 0, 0],
  shR: [-0.55, 0, -0.45], elR: [-1.95, 0, 0], haR: [0, 0, 0],
  thL: [-0.55, 0, 0.12], knL: [0.85, 0, 0], ftL: [-0.3, 0, 0],
  thR: [0.32, 0, -0.14], knR: [0.3, 0, 0], ftR: [-0.62, 0, 0],
  ofs: [0, -0.045, 0], yaw: 0, tilt: 0,
};

export const STAND = {
  spine: [0.02, 0, 0], neck: [0, 0, 0], head: [0, 0, 0],
  shL: [0.05, 0, 0.18], elL: [-0.25, 0, 0], haL: [0, 0, 0],
  shR: [0.05, 0, -0.18], elR: [-0.25, 0, 0], haR: [0, 0, 0],
  thL: [0, 0, 0.05], knL: [0, 0, 0], ftL: [0, 0, 0],
  thR: [0, 0, -0.05], knR: [0, 0, 0], ftR: [0, 0, 0],
  ofs: [0, 0, 0], yaw: 0, tilt: 0,
};

/** Merge partial pose onto a base. */
export const P = (over, base = GUARD) => ({ ...base, ...over });

export const POSES = {
  guard: GUARD,
  stand: STAND,
  // ---- Tumbukan Lurus (straight punch, right hand) ----
  punchWind: P({ spine: [0.2, 0.25, 0], shR: [0.35, 0, -0.35], elR: [-2.3, 0, 0], shL: [-1.3, 0, 0.2], elL: [-0.9, 0, 0], ofs: [0, -0.08, -0.06], head: [-0.05, -0.1, 0] }),
  punchHit: P({ spine: [0.22, -0.75, 0], shR: [-1.62, 0.15, 0.05], elR: [-0.05, 0, 0], haR: [0.1, 0, 0], shL: [-0.3, 0, 0.5], elL: [-1.9, 0, 0], ofs: [0, -0.07, 0.16], head: [-0.05, 0.45, 0], thR: [0.55, 0, -0.1], knR: [0.15, 0, 0], ftR: [-0.7, 0, 0] }),
  // ---- Tendangan Depan (front kick, right leg) ----
  frontChamber: P({ spine: [-0.1, -0.2, 0], thR: [-1.55, 0, -0.05], knR: [2.0, 0, 0], ftR: [0.2, 0, 0], thL: [-0.1, 0, 0.08], knL: [0.25, 0, 0], ftL: [-0.15, 0, 0], ofs: [0, 0.02, -0.02], shL: [-0.7, 0, 0.6], elL: [-1.4, 0, 0], shR: [-0.2, 0, -0.7], elR: [-1.6, 0, 0] }),
  frontKick: P({ spine: [-0.3, -0.2, 0], thR: [-1.65, 0, -0.05], knR: [0.05, 0, 0], ftR: [0.7, 0, 0], thL: [0.05, 0, 0.08], knL: [0.2, 0, 0], ftL: [-0.25, 0, 0], ofs: [0, 0.03, 0.1], shL: [-0.4, 0, 0.9], elL: [-1.2, 0, 0], shR: [0.2, 0, -0.9], elR: [-1.2, 0, 0], head: [0.15, 0.1, 0] }),
  // ---- Tendangan Sabit (crescent kick) ----
  sabitChamber: P({ yaw: -0.9, spine: [0, 0.2, 0.25], thR: [-1.3, 0.3, -0.9], knR: [2.1, 0, 0], ftR: [0.3, 0, 0], thL: [-0.05, 0, 0.1], knL: [0.3, 0, 0], ftL: [-0.2, 0, 0], tilt: 0.15, ofs: [0, 0.02, 0] }),
  sabitKick: P({ yaw: 0.5, spine: [0, -0.5, 0.45], thR: [-1.5, -0.5, -1.25], knR: [0.15, 0, 0], ftR: [0.6, 0, 0], thL: [0.05, 0, 0.12], knL: [0.25, 0, 0], ftL: [-0.3, 0, 0], tilt: 0.35, ofs: [0, 0.04, 0.12], shL: [-0.3, 0, 1.2], elL: [-0.8, 0, 0], shR: [0.4, 0, -1.0], elR: [-0.9, 0, 0], head: [0, 0.3, -0.2] }),
  // ---- Sapuan (low spinning sweep) ----
  sweepDown: P({ ofs: [0, -0.28, 0], spine: [0.5, 0, 0], thL: [-1.4, 0, 0.3], knL: [2.4, 0, 0], ftL: [-0.9, 0, 0], thR: [-0.2, 0, -1.25], knR: [0.1, 0, 0], ftR: [0.2, 0, 0], shL: [-0.6, 0, 1.1], elL: [-0.4, 0, 0], shR: [-0.9, 0, -0.6], elR: [-0.5, 0, 0], head: [-0.4, 0, 0] }),
  // ---- reactions ----
  hurt: P({ spine: [-0.5, 0.2, 0.1], head: [-0.5, 0, 0.15], shL: [-0.6, 0, 1.0], elL: [-0.9, 0, 0], shR: [-0.4, 0, -1.1], elR: [-0.8, 0, 0], ofs: [0, -0.03, -0.12], thL: [-0.3, 0, 0.15], knL: [0.5, 0, 0] }),
  stumble: P({ spine: [0.55, 0.3, -0.25], head: [0.3, 0.2, 0], shL: [-2.2, 0, 1.2], elL: [-0.3, 0, 0], shR: [0.6, 0, -1.3], elR: [-0.4, 0, 0], ofs: [0, -0.06, -0.08], thL: [-0.2, 0, 0.3], knL: [0.6, 0, 0], tilt: -0.12 }),
  // lying on the back (body group rotation handles the fall itself)
  lie: P({ spine: [-0.2, 0, 0], head: [-0.3, 0.3, 0], shL: [-0.2, 0, 1.6], elL: [-0.4, 0, 0], shR: [-0.2, 0, -1.6], elR: [-0.4, 0, 0], thL: [-0.5, 0, 0.3], knL: [0.9, 0, 0], thR: [-0.1, 0, -0.25], knR: [0.2, 0, 0], ftL: [0, 0, 0], ftR: [0, 0, 0], ofs: [0, -0.3, 0] }),
  getUpKneel: P({ ofs: [0, -0.2, 0], spine: [0.5, 0, 0], thL: [-1.4, 0, 0.1], knL: [1.8, 0, 0], ftL: [-0.4, 0, 0], thR: [0.3, 0, -0.1], knR: [1.9, 0, 0], ftR: [-0.4, 0, 0], shL: [-0.6, 0, 0.3], elL: [-0.3, 0, 0], shR: [-0.6, 0, -0.3], elR: [-0.3, 0, 0] }),
  // ---- clash flurry ----
  flurryA: P({ spine: [0.2, -0.6, 0], shR: [-1.6, 0, 0], elR: [-0.1, 0, 0], shL: [-0.9, 0, 0.3], elL: [-1.6, 0, 0], ofs: [0, -0.06, 0.1] }),
  flurryB: P({ spine: [0.2, 0.4, 0], shL: [-1.6, 0, 0], elL: [-0.1, 0, 0], shR: [-0.7, 0, -0.3], elR: [-1.8, 0, 0], ofs: [0, -0.06, 0.1] }),
  // ---- specials ----
  charge: P({ ofs: [0, -0.12, -0.05], spine: [0.25, 0, 0], shL: [-0.9, 0.6, 0.2], elL: [-1.2, 0, 0], shR: [-0.9, -0.6, -0.2], elR: [-1.2, 0, 0], head: [-0.15, 0, 0], thL: [-0.6, 0, 0.35], knL: [1.0, 0, 0], thR: [0.3, 0, -0.35], knR: [0.6, 0, 0] }),
  pushPalms: P({ ofs: [0, -0.06, 0.08], spine: [0.1, 0, 0], shL: [-1.55, -0.25, 0.1], elL: [-0.15, 0, 0], haL: [-1.2, 0, 0], shR: [-1.55, 0.25, -0.1], elR: [-0.15, 0, 0], haR: [-1.2, 0, 0], head: [0, 0, 0] }),
  armUp: P({ shR: [-2.9, 0, -0.15], elR: [-0.2, 0, 0], shL: [-0.8, 0, 0.6], elL: [-1.2, 0, 0], spine: [-0.2, 0, 0], head: [-0.35, 0, 0], ofs: [0, -0.02, 0] }),
  dashLean: P({ spine: [0.55, 0, 0], shL: [0.7, 0, 0.3], elL: [-0.3, 0, 0], shR: [0.7, 0, -0.3], elR: [-0.3, 0, 0], head: [-0.4, 0, 0], ofs: [0, -0.08, 0] }),
  tuck: P({ ofs: [0, 0.05, 0], spine: [0.4, 0, 0], thL: [-1.8, 0, 0.2], knL: [2.3, 0, 0], thR: [-1.6, 0, -0.2], knR: [2.3, 0, 0], shL: [-1.4, 0, 0.3], elL: [-1.8, 0, 0], shR: [-1.4, 0, -0.3], elR: [-1.8, 0, 0] }),
  // Thunder Slam: deep power-up crouch → explosive take-off → (tuck flip) → right leg raised high → heel
  // driven down → one-knee landing
  slamCrouch: P({ ofs: [0, -0.22, -0.02], spine: [0.55, 0, 0], neck: [0, 0, 0], head: [-0.5, 0, 0], yaw: 0, tilt: 0,
    thL: [-1.2, 0, 0.3], knL: [2.1, 0, 0], ftL: [-0.9, 0, 0], thR: [-1.05, 0, -0.3], knR: [2.05, 0, 0], ftR: [-1.0, 0, 0],
    shL: [0.85, 0, 0.45], elL: [-0.35, 0, 0], haL: [0, 0, 0], shR: [0.85, 0, -0.45], elR: [-0.35, 0, 0], haR: [0, 0, 0] }),
  slamLaunch: P({ ofs: [0, 0.03, 0], spine: [-0.2, 0, 0], neck: [0, 0, 0], head: [-0.35, 0, 0], yaw: 0, tilt: 0,
    thL: [-0.15, 0, 0.06], knL: [0.25, 0, 0], ftL: [0.75, 0, 0], thR: [0.2, 0, -0.06], knR: [0.2, 0, 0], ftR: [0.8, 0, 0],
    shL: [-2.85, 0, 0.35], elL: [-0.15, 0, 0], haL: [0, 0, 0], shR: [-2.85, 0, -0.35], elR: [-0.15, 0, 0], haR: [0, 0, 0] }),
  slamAxe: P({ ofs: [0, 0, -0.04], spine: [-0.15, 0, 0], neck: [0, 0, 0], head: [0.35, 0, 0], yaw: 0, tilt: 0,
    thR: [-2.35, 0, -0.08], knR: [0.05, 0, 0], ftR: [-0.4, 0, 0], thL: [-0.2, 0, 0.12], knL: [1.5, 0, 0], ftL: [0.45, 0, 0],
    shL: [-0.7, 0, 1.4], elL: [-0.4, 0, 0], haL: [0, 0, 0], shR: [-0.7, 0, -1.4], elR: [-0.4, 0, 0], haR: [0, 0, 0] }),
  slamDown: P({ ofs: [0, -0.02, 0.04], spine: [0.6, 0, 0], neck: [0, 0, 0], head: [0.1, 0, 0], yaw: 0, tilt: 0,
    thR: [-0.95, 0, -0.08], knR: [0, 0, 0], ftR: [-0.4, 0, 0], thL: [0.55, 0, 0.12], knL: [1.1, 0, 0], ftL: [0.3, 0, 0],
    shL: [0.9, 0, 0.7], elL: [-0.6, 0, 0], haL: [0, 0, 0], shR: [0.9, 0, -0.7], elR: [-0.6, 0, 0], haR: [0, 0, 0] }),
  slamLand: P({ ofs: [0, -0.2, 0], spine: [0.5, 0, 0], neck: [0, 0, 0], head: [-0.5, 0, 0], yaw: 0, tilt: 0,
    thL: [-1.3, 0, 0.12], knL: [1.95, 0, 0], ftL: [-0.65, 0, 0], thR: [0.35, 0, -0.1], knR: [1.22, 0, 0], ftR: [0.3, 0, 0],
    shR: [-0.6, 0, -0.15], elR: [-0.1, 0, 0], haR: [0, 0, 0], shL: [0.9, 0, 0.9], elL: [-0.3, 0, 0], haL: [0, 0, 0] }),
  slamHop: P({ ofs: [0, 0.02, 0], spine: [0.15, 0, 0], thL: [-0.9, 0, 0.12], knL: [1.5, 0, 0], ftL: [0.3, 0, 0], thR: [-0.5, 0, -0.12], knR: [1.4, 0, 0], ftR: [0.3, 0, 0],
    shL: [-1.1, 0, 0.5], elL: [-1.3, 0, 0], shR: [-0.8, 0, -0.6], elR: [-1.5, 0, 0] }),
  // Meteor Smash: fire fist raised → one-knee floor punch → (slamCrouch, slamLaunch) → both hands clasped
  // before the face, leaning back → hammered down → (slamLand, slamHop)
  meteorFist: P({ ofs: [0, -0.14, 0], spine: [0.2, -0.2, 0], head: [-0.1, 0.15, 0],
    shR: [-1.4, 0, -1.2], elR: [-1.4, 0, 0], shL: [-1.3, 0.2, 0.35], elL: [-0.7, 0, 0],
    thL: [-0.9, 0, 0.3], knL: [1.35, 0, 0], ftL: [-0.45, 0, 0], thR: [0.4, 0, -0.25], knR: [0.8, 0, 0], ftR: [-0.6, 0, 0] }),
  meteorPunch: P({ ofs: [0, -0.24, 0.04], spine: [0.7, 0.25, 0], head: [-0.6, -0.2, 0],
    shR: [-0.95, 0, 0.1], elR: [-0.05, 0, 0], shL: [0.6, 0, 0.9], elL: [-0.4, 0, 0],
    thL: [-1.3, 0, 0.12], knL: [1.95, 0, 0], ftL: [-0.65, 0, 0], thR: [0.35, 0, -0.1], knR: [1.22, 0, 0], ftR: [0.3, 0, 0] }),
  meteorWind: P({ ofs: [0, 0, 0], spine: [-0.3, 0, 0], head: [0.2, 0, 0],
    shL: [-1.75, 0, -0.5], elL: [-0.15, 0, 0], shR: [-1.75, 0, 0.5], elR: [-0.15, 0, 0],
    thL: [-1.0, 0, 0.15], knL: [1.6, 0, 0], ftL: [0.3, 0, 0], thR: [-0.5, 0, -0.15], knR: [1.4, 0, 0], ftR: [0.3, 0, 0] }),
  meteorHammer: P({ ofs: [0, 0, 0], spine: [0.45, 0, 0], head: [-0.25, 0, 0],
    shL: [-1.2, 0, -0.45], elL: [-0.05, 0, 0], shR: [-1.2, 0, 0.45], elR: [-0.05, 0, 0],
    thL: [0.3, 0, 0.12], knL: [1.3, 0, 0], ftL: [0.4, 0, 0], thR: [-0.2, 0, -0.12], knR: [1.1, 0, 0], ftR: [0.4, 0, 0] }),
  // thrown into the air on the back (the body group turns her over): limp and arched, then folded round the blow
  airHurt: P({ ofs: [0, 0, 0], spine: [-0.3, 0, 0], neck: [0, 0, 0], head: [-0.45, 0, 0],
    shL: [-0.9, 0, 1.3], elL: [-0.5, 0, 0], shR: [-0.9, 0, -1.3], elR: [-0.5, 0, 0],
    thL: [-0.7, 0, 0.25], knL: [1.3, 0, 0], ftL: [0.3, 0, 0], thR: [-0.25, 0, -0.2], knR: [0.8, 0, 0], ftR: [0.3, 0, 0] }),
  airFold: P({ ofs: [0, 0, 0], spine: [0.55, 0, 0], neck: [0, 0, 0], head: [0.3, 0, 0],
    shL: [-1.5, 0, 0.6], elL: [-0.3, 0, 0], shR: [-1.5, 0, -0.6], elR: [-0.3, 0, 0],
    thL: [-1.25, 0, 0.2], knL: [0.5, 0, 0], ftL: [0.3, 0, 0], thR: [-1.0, 0, -0.2], knR: [0.4, 0, 0], ftR: [0.3, 0, 0] }),
  // ---- victory ----
  victory: P({ spine: [-0.1, 0, 0], shR: [-3.0, 0, -0.2], elR: [-0.15, 0, 0], shL: [0.15, 0, 0.5], elL: [-2.2, 0, 0], haL: [0, 0, 0], head: [-0.2, 0, 0], thL: [-0.05, 0, 0.08], knL: [0.05, 0, 0], ftL: [0, 0, 0], thR: [0.05, 0, -0.08], knR: [0.05, 0, 0], ftR: [0, 0, 0], ofs: [0, 0, 0] }),
  victoryJump: P({ spine: [-0.15, 0, 0], shR: [-3.0, 0, -0.3], elR: [0, 0, 0], shL: [-3.0, 0, 0.3], elL: [0, 0, 0], head: [-0.3, 0, 0], thL: [-0.6, 0, 0.1], knL: [1.3, 0, 0], thR: [-0.2, 0, -0.1], knR: [1.0, 0, 0], ftL: [0, 0, 0], ftR: [0, 0, 0], ofs: [0, 0, 0] }),
  pose: P({ spine: [0.1, -0.5, 0], shL: [-1.5, 0.3, 0.3], elL: [-0.1, 0, 0], haL: [-1.3, 0, 0], shR: [-0.4, 0, -0.5], elR: [-2.1, 0, 0], ofs: [0, -0.12, 0], thL: [-0.9, 0, 0.4], knL: [1.3, 0, 0], ftL: [-0.4, 0, 0], thR: [0.5, 0, -0.3], knR: [0.4, 0, 0], ftR: [-0.9, 0, 0] }),
};
