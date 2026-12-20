// Persistent settings in localStorage (wrapped in try/catch: private mode / disabled storage still works).
const KEY = 'pendekar-matematik:settings';

const DEFAULTS = {
  lang: 'bm', quality: 'auto', music: true, sound: true, vibration: true,
  timer: false,
  specialAttack: false, // true: the other player may keep answering (and attacking) while a special plays
  setup: {
    p1: { name: '', fighter: 'aisyah' },
    p2: { name: '', fighter: 'arjun', cpu: false },
    arena: 'padang', topic: 'sifir', level: 'mudah',
  },
  onlineName: '', onlineFighter: 'aisyah',
};

export const settings = load();

function load() {
  try {
    const raw = localStorage.getItem(KEY);
    if (raw) {
      const s = JSON.parse(raw);
      return { ...DEFAULTS, ...s, setup: { ...DEFAULTS.setup, ...(s.setup || {}), p1: { ...DEFAULTS.setup.p1, ...(s.setup?.p1 || {}) }, p2: { ...DEFAULTS.setup.p2, ...(s.setup?.p2 || {}) } } };
    }
  } catch (e) { /* ignore */ }
  return JSON.parse(JSON.stringify(DEFAULTS));
}

export function saveSettings() {
  try { localStorage.setItem(KEY, JSON.stringify(settings)); } catch (e) { /* ignore */ }
}
