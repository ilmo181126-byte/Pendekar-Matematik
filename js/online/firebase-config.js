// Paste your Firebase web app config here (see README → "Firebase setup").
// This config is NOT a secret: it only identifies your project. database.rules.json protects the data.
// While apiKey/databaseURL are empty, the online button shows "Mod dalam talian belum disediakan".
export const firebaseConfig = {
  apiKey: 'AIzaSyDeWP51bu2iQj5lLK6yBdpWN4TmV6II8T4',
  authDomain: 'pendekar-matematik-20599.firebaseapp.com',
  databaseURL: 'https://pendekar-matematik-20599-default-rtdb.asia-southeast1.firebasedatabase.app',
  projectId: 'pendekar-matematik-20599',
  storageBucket: 'pendekar-matematik-20599.firebasestorage.app',
  messagingSenderId: '462534694522',
  appId: '1:462534694522:web:1bffacf23a9d2cecbb0dc3',
};

export const isFirebaseConfigured = () => !!(firebaseConfig.apiKey && firebaseConfig.databaseURL);
