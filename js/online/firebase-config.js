// Paste your Firebase web app config here (see README → "Firebase setup").
// This config is NOT a secret: it only identifies your project. database.rules.json protects the data.
// While apiKey/databaseURL are empty, the online button shows "Mod dalam talian belum disediakan".
export const firebaseConfig = {
  apiKey: '',
  authDomain: '',
  databaseURL: '',      // e.g. https://your-project-default-rtdb.asia-southeast1.firebasedatabase.app
  projectId: '',
  appId: '',
};

export const isFirebaseConfigured = () => !!(firebaseConfig.apiKey && firebaseConfig.databaseURL);
