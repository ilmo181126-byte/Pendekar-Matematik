// Keyframed clips. Each key: { pose, d (seconds to reach it), ease, face, hit (fires the impact callback),
// trail: 'handR' | 'footR' (start a motion trail), sq: [sx, sy] squash impulse }.
// Every attack has anticipation → fast strike → follow-through.
export const MOVES = {
  lurus: { name: 'm_lurus', limb: 'handR', reach: 0.95, keys: [
    { pose: 'punchWind', d: 0.13, ease: 'out', face: 'attack', sq: [1.08, 0.92] },
    { pose: 'punchHit', d: 0.06, ease: 'in', trail: 'handR' },
    { pose: 'punchHit', d: 0.0, hit: true },
    { pose: 'punchHit', d: 0.12 },
    { pose: 'guard', d: 0.26, ease: 'inout', face: 'focus' },
  ] },
  depan: { name: 'm_depan', limb: 'footR', reach: 1.05, keys: [
    { pose: 'frontChamber', d: 0.14, ease: 'out', face: 'attack', sq: [0.94, 1.08] },
    { pose: 'frontKick', d: 0.07, ease: 'in', trail: 'footR' },
    { pose: 'frontKick', d: 0.0, hit: true },
    { pose: 'frontKick', d: 0.12 },
    { pose: 'frontChamber', d: 0.12, ease: 'inout' },
    { pose: 'guard', d: 0.2, ease: 'inout', face: 'focus' },
  ] },
  sabit: { name: 'm_sabit', limb: 'footR', reach: 1.0, keys: [
    { pose: 'sabitChamber', d: 0.15, ease: 'out', face: 'attack', sq: [1.06, 0.94] },
    { pose: 'sabitKick', d: 0.08, ease: 'in', trail: 'footR' },
    { pose: 'sabitKick', d: 0.0, hit: true },
    { pose: 'sabitKick', d: 0.12 },
    { pose: 'guard', d: 0.3, ease: 'inout', face: 'focus' },
  ] },
  sapuan: { name: 'm_sapuan', limb: 'footR', reach: 1.05, keys: [
    { pose: 'getUpKneel', d: 0.12, ease: 'out', face: 'attack', sq: [1.12, 0.88] },
    { pose: 'sweepDown', d: 0.06, ease: 'out', trail: 'footR', spin: 1 },
    { pose: 'sweepDown', d: 0.16, spinTo: 1 },
    { pose: 'sweepDown', d: 0.0, hit: true },
    { pose: 'sweepDown', d: 0.1 },
    { pose: 'guard', d: 0.28, ease: 'inout', face: 'focus' },
  ] },
  hurt: { keys: [
    { pose: 'hurt', d: 0.06, ease: 'out', face: 'hurt', sq: [1.12, 0.86] },
    { pose: 'hurt', d: 0.22 },
    { pose: 'guard', d: 0.3, ease: 'inout', face: 'focus' },
  ] },
  stumble: { keys: [
    { pose: 'stumble', d: 0.12, ease: 'out', face: 'hurt', sq: [0.92, 1.06] },
    { pose: 'stumble', d: 0.3 },
    { pose: 'guard', d: 0.35, ease: 'inout', face: 'focus' },
  ] },
  getUp: { keys: [
    { pose: 'getUpKneel', d: 0.3, ease: 'out', face: 'hurt' },
    { pose: 'getUpKneel', d: 0.15 },
    { pose: 'guard', d: 0.3, ease: 'out', face: 'focus', sq: [0.9, 1.1] },
  ] },
  victory: { keys: [
    { pose: 'getUpKneel', d: 0.15, ease: 'out', face: 'happy', sq: [1.12, 0.88] },
    { pose: 'victoryJump', d: 0.18, ease: 'out', jump: 0.55 },
    { pose: 'victoryJump', d: 0.25 },
    { pose: 'victory', d: 0.25, ease: 'inout', land: true },
  ] },
};

export const BASIC_MOVE_IDS = ['depan', 'lurus', 'sabit', 'sapuan'];
