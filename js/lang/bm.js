// Bahasa Melayu (default). "SPECIAL MOVE ..." strings stay in English in both languages.
export default {
  gameTitle: 'Pendekar Matematik',
  tagline: 'Jawab betul, serang lawan!',
  onePlayerDevice: 'Satu Peranti',
  online: 'Dalam Talian',
  settings: 'Tetapan',
  language: 'Bahasa',
  graphics: 'Grafik',
  qAuto: 'Auto', qTinggi: 'Tinggi', qSederhana: 'Sederhana', qRendah: 'Rendah',
  music: 'Muzik', sound: 'Bunyi', vibration: 'Getaran',
  on: 'Buka', off: 'Tutup',
  close: 'Tutup', back: 'Kembali', next: 'Seterusnya', start: 'Mula!',
  player: 'Pemain', player1: 'Pemain 1', player2: 'Pemain 2',
  name: 'Nama', friend: 'Kawan', computer: 'Komputer', opponent: 'Lawan',
  chooseFighter: 'Pilih Pendekar', arena: 'Gelanggang', topic: 'Topik', level: 'Tahap', roundTimer: 'Masa Pusingan',
  timerOff: 'Tiada had', seconds: 'saat',
  matchSetup: 'Persediaan Perlawanan',

  // topics
  t_sifir: 'Sifir (×)', t_bahagi: 'Bahagi (÷)', t_tambahtolak: 'Tambah & Tolak', t_gstk: 'GSTK', t_fstb: 'FSTB', t_campur: 'Campur',
  // levels
  l_mudah: 'Mudah', l_sederhana: 'Sederhana', l_sukar: 'Sukar',
  // arenas
  a_padang: 'Padang Sekolah', a_kampung: 'Kampung', a_malam: 'Gelanggang Malam',
  // fighters
  f_aisyah: 'Aisyah', f_mei: 'Mei Ling', f_arjun: 'Arjun', f_danial: 'Danial',
  fd_aisyah: 'Pantas dan lincah. Tendangan puting beliung!',
  fd_mei: 'Bayang ungu yang sukar dikesan.',
  fd_arjun: 'Penumbuk berapi. Hentakan meteor!',
  fd_danial: 'Pantas seperti kilat!',

  // questions
  q_lcm: (a, b) => `GSTK bagi ${a} dan ${b} = ?`,
  q_hcf: (a, b) => `FSTB bagi ${a} dan ${b} = ?`,

  // panel
  correctHits: (c, h) => `Betul ${c} · Serangan ${h}`,
  answering: 'Menjawab...',
  specialActive: '⚡ JURUS ISTIMEWA!',
  locked: 'Tunggu...',
  question: 'Soalan',
  score: 'Skor',
  specialEnergy: 'SPECIAL MOVE ENERGY',
  specialBtn: 'SPECIAL MOVE!',
  specialReady: 'SPECIAL MOVE READY!',
  specialHit: 'SPECIAL HIT!',
  you: 'ANDA',

  // announcements
  correct: 'JAWAPAN BETUL!',
  wrong: 'JAWAPAN SALAH!',
  hit: 'SERANGAN BERJAYA!',
  clash: 'SERANGAN BERTEMBUNG!',
  ko: 'K.O.!',
  draw: 'SERI!',
  timeUp: 'MASA TAMAT!',
  fight: 'LAWAN!',
  wins: (n) => `${n} MENANG!`,

  // moves
  m_depan: 'Tendangan Depan', m_lurus: 'Tumbukan Lurus', m_sabit: 'Tendangan Sabit', m_sapuan: 'Sapuan',

  // pause / results
  paused: 'Rehat',
  resume: 'Sambung', restart: 'Ulang', mainMenu: 'Menu Utama',
  leaveRoom: 'Keluar Bilik', leaveConfirm: 'Keluar dari bilik? Lawan akan menang.', yes: 'Ya', no: 'Tidak',
  results: 'Keputusan',
  playAgain: 'Main Lagi',
  waitingOpponent: 'Menunggu lawan...',
  st_correct: 'Betul', st_wrong: 'Salah', st_accuracy: 'Ketepatan', st_streak: 'Rentetan Terbaik', st_specials: 'Jurus Digunakan',

  // how to play
  howTo: 'Cara Bermain',
  howToBody: [
    'Kedua-dua pemain menjawab soalan matematik pada masa yang sama.',
    'Jawapan betul = pendekar anda menyerang! Lawan hilang 10 HP.',
    'Jika kedua-dua pemain betul dalam 1 saat, serangan bertembung — tiada kecederaan.',
    'Jawapan salah = butang dikunci 1.5 saat.',
    '5 jawapan betul mengisi tenaga. Tekan SPECIAL MOVE! untuk serangan -20 HP.',
    'Papan kekunci: P1 Q W / A S, jurus E. P2 O P / K L, jurus I.',
  ],

  // online
  createRoom: 'Cipta Bilik', joinRoom: 'Sertai Bilik',
  roomCode: 'Kod Bilik', enterCode: 'Masukkan kod 6 aksara',
  copy: 'Salin', share: 'Kongsi', copied: 'Disalin!',
  shareText: (code) => `Jom lawan saya dalam Pendekar Matematik! Kod bilik: ${code}`,
  join: 'Sertai', ready: 'Sedia', notReady: 'Belum sedia', startMatch: 'Mula Perlawanan',
  lobby: 'Lobi', host: 'Hos', guest: 'Tetamu',
  waitingGuest: 'Menunggu kawan menyertai...',
  waitingHost: 'Menunggu hos memulakan perlawanan...',
  onlineNotSetup: 'Mod dalam talian belum disediakan',
  onlineNotSetupBody: 'Isikan js/online/firebase-config.js dahulu (lihat README). Untuk ujian, buka ?transport=local dalam dua tab.',
  errWrongCode: 'Kod bilik tidak dijumpai. Semak semula kod.',
  errFull: 'Bilik ini sudah penuh.',
  errClosed: 'Bilik ini sudah ditutup.',
  errOffline: 'Tiada sambungan internet.',
  errAnonOff: 'Log masuk Anonymous belum dihidupkan dalam Firebase (Authentication → Sign-in method → Anonymous).',
  errDomain: 'Domain laman ini belum dibenarkan dalam Firebase (Authentication → Settings → Authorized domains).',
  errRules: 'Firebase menolak akses. Semak peraturan Realtime Database (tab Rules) sudah di-Publish.',
  errGeneric: 'Ralat sambungan. Cuba lagi.',
  connecting: 'Menyambung...',
  oppDisconnected: (s) => `Lawan terputus... menunggu (${s})`,
  oppLeft: 'Lawan telah keluar.',
  testTransport: 'Mod ujian (tab tempatan)',
  rematchWait: 'Menunggu lawan untuk Main Lagi...',
  hostLeft: 'Hos telah keluar.',

  // debug
  debugFill: 'Isi tenaga', debugKo: 'Paksa KO',
};
