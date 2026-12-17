// The fighters. To add one: add an entry here (+ f_<id>/fd_<id> text in the language files)
// and a special-move file in js/specials/ registered in js/specials/index.js.
export const ROSTER = [
  {
    id: 'aisyah', nameKey: 'f_aisyah', descKey: 'fd_aisyah',
    color: '#29c76f', color2: '#b6ff6a', sash: 0x22b85a,
    skin: 0xf6cfae, hair: { type: 'tudung', color: 0x16161d, trim: 0x22b85a },
    eyes: '#2d6b3e', gender: 'girl',
    special: 'tornado', specialName: 'TORNADO KICK!',
  },
  {
    id: 'mei', nameKey: 'f_mei', descKey: 'fd_mei',
    color: '#a24dff', color2: '#ffb3ff', sash: 0x8a3df0,
    skin: 0xfbdcc4, hair: { type: 'bun', color: 0x2a1a22 },
    eyes: '#6a2fb0', gender: 'girl',
    special: 'phantom', specialName: 'PHANTOM PURPLE STRIKE!',
  },
  {
    id: 'arjun', nameKey: 'f_arjun', descKey: 'fd_arjun',
    color: '#ff4a2e', color2: '#ffc23d', sash: 0xd8261c,
    skin: 0xc98f62, hair: { type: 'headband', color: 0x141014, band: 0xe02a20 },
    eyes: '#5a2a10', gender: 'boy',
    special: 'dragon', specialName: 'DRAGON FIRE BLAST!',
  },
  {
    id: 'danial', nameKey: 'f_danial', descKey: 'fd_danial',
    color: '#2e8cff', color2: '#8fe9ff', sash: 0x1f6fe0,
    skin: 0xe9b88e, hair: { type: 'short', color: 0x2b1d14 },
    eyes: '#1d4f9a', gender: 'boy',
    special: 'thunder', specialName: 'THUNDER BLAST!',
  },
];

export const getFighterDef = (id) => ROSTER.find((f) => f.id === id) || ROSTER[0];
