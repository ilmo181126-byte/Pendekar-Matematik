// Firebase Realtime Database + Anonymous Auth transport. Same interface as LocalTransport.
// The SDK is loaded from the pinned gstatic CDN through the import map only when this file is used.
import { firebaseConfig } from './firebase-config.js';
// Keys are always non-numeric strings (room codes, push ids, "o00001") so Firebase never turns objects into arrays.

export class FirebaseTransport {
  constructor() { this.name = 'firebase'; this.offset = 0; this.dc = new Map(); }

  async init() {
    const [{ initializeApp, getApps }, auth, db] = await Promise.all([
      import('firebase/app'), import('firebase/auth'), import('firebase/database'),
    ]);
    this.fb = db;
    this.app = getApps()[0] || initializeApp(firebaseConfig);
    this.auth = auth.getAuth(this.app);
    // wait for the saved sign-in (keeps the same uid after a refresh, so rejoining works)
    if (this.auth.authStateReady) await this.auth.authStateReady();
    const cred = this.auth.currentUser ? { user: this.auth.currentUser } : await auth.signInAnonymously(this.auth);
    this.uid = cred.user.uid;
    this.db = db.getDatabase(this.app);
    db.onValue(db.ref(this.db, '.info/serverTimeOffset'), (s) => { this.offset = s.val() || 0; });
    return this.uid;
  }
  serverNow() { return Date.now() + this.offset; }
  serverTimestamp() { return this.fb.serverTimestamp(); }
  ref(path) { return this.fb.ref(this.db, path); }

  async get(path) { const s = await this.fb.get(this.ref(path)); return s.exists() ? s.val() : null; }
  set(path, val) { return this.fb.set(this.ref(path), val); }
  update(path, obj) { return this.fb.update(this.ref(path), obj); }
  remove(path) { return this.fb.remove(this.ref(path)); }
  async push(path, val) { const r = this.fb.push(this.ref(path)); await this.fb.set(r, val); return r.key; }
  async transaction(path, fn) {
    const res = await this.fb.runTransaction(this.ref(path), (cur) => fn(cur));
    return { committed: res.committed, value: res.snapshot.val() };
  }
  on(path, cb) { return this.fb.onValue(this.ref(path), (s) => cb(s.exists() ? s.val() : null)); }
  onChildAdded(path, cb) { return this.fb.onChildAdded(this.ref(path), (s) => cb(s.key, s.val())); }
  onDisconnect(path, op, val) {
    const d = this.fb.onDisconnect(this.ref(path));
    this.dc.set(path, d);
    if (op === 'remove') return d.remove();
    if (op === 'update') return d.update(val);
    return d.set(val);
  }
  cancelOnDisconnect(path) { const d = this.dc.get(path); if (d) { d.cancel(); this.dc.delete(path); } }
  onConnection(cb) { return this.fb.onValue(this.ref('.info/connected'), (s) => cb(!!s.val())); }
}
