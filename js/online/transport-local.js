// Test transport: a tiny realtime "database" shared by tabs of the same browser.
// Every write is stored as its own small "op" in localStorage (so two tabs never overwrite each other's
// writes) and broadcast to the other tabs with BroadcastChannel. Each tab keeps the tree in memory.
// Lets you test the whole online flow (create, join, lobby, match, rematch, disconnect + rejoin) with no Firebase.
const OP_PREFIX = 'pendekar-matematik:op:';
const MAX_OPS = 400;
const SV = { '.sv': 'timestamp' };

const split = (path) => path.split('/').filter(Boolean);
function getAt(tree, path) { let n = tree; for (const k of split(path)) { if (n == null || typeof n !== 'object') return null; n = n[k]; } return n ?? null; }
function setAt(tree, path, val) {
  const keys = split(path);
  if (!keys.length) return val ?? {};
  let n = tree;
  for (let i = 0; i < keys.length - 1; i++) { if (n[keys[i]] == null || typeof n[keys[i]] !== 'object') n[keys[i]] = {}; n = n[keys[i]]; }
  const last = keys[keys.length - 1];
  if (val === null || val === undefined) delete n[last]; else n[last] = val;
  return tree;
}
function resolveSV(v) {
  if (v && typeof v === 'object') {
    if (v['.sv'] === 'timestamp') return Date.now();
    const o = Array.isArray(v) ? [] : {};
    for (const k of Object.keys(v)) o[k] = resolveSV(v[k]);
    return o;
  }
  return v;
}
const pushId = () => Date.now().toString(36).padStart(9, '0') + Math.random().toString(36).slice(2, 8);

export class LocalTransport {
  constructor() {
    this.name = 'local';
    this.subs = new Set();
    this.disconnectOps = new Map();
    this.applied = new Set();
    this.tree = {};
    this._load();
    this.chan = typeof BroadcastChannel !== 'undefined' ? new BroadcastChannel('pendekar-matematik') : null;
    if (this.chan) this.chan.onmessage = (e) => this._receive(e.data);
    window.addEventListener('storage', (e) => {
      if (e.key && e.key.startsWith(OP_PREFIX) && e.newValue) { try { this._receive({ key: e.key, op: JSON.parse(e.newValue) }); } catch (err) { /* ignore */ } }
    });
    window.addEventListener('pagehide', () => this._runDisconnect());
  }

  _opKeys() {
    const keys = [];
    try { for (let i = 0; i < localStorage.length; i++) { const k = localStorage.key(i); if (k && k.startsWith(OP_PREFIX)) keys.push(k); } } catch (e) { /* ignore */ }
    return keys.sort();
  }
  _load() {
    const keys = this._opKeys();
    for (const k of keys) { try { this._apply(k, JSON.parse(localStorage.getItem(k))); } catch (e) { /* ignore */ } }
    if (keys.length > MAX_OPS) {
      // compact into one snapshot op (test transport only; old rooms are dropped after a day)
      const day = Date.now() - 86400000;
      const rooms = this.tree.rooms || {};
      for (const c of Object.keys(rooms)) if (!(rooms[c].createdAt > day)) delete rooms[c];
      const snapKey = OP_PREFIX + this._stamp();
      try {
        localStorage.setItem(snapKey, JSON.stringify({ kind: 'set', path: '', val: this.tree }));
        keys.forEach((k) => localStorage.removeItem(k));
      } catch (e) { /* ignore */ }
    }
  }
  _stamp() { return Date.now().toString(36).padStart(9, '0') + Math.random().toString(36).slice(2, 8); }
  _apply(key, op) {
    if (!op || this.applied.has(key)) return;
    this.applied.add(key);
    if (op.kind === 'set') {
      if (!op.path) this.tree = op.val || {}; else setAt(this.tree, op.path, op.val);
    } else if (op.kind === 'update') {
      for (const [k, v] of Object.entries(op.val)) setAt(this.tree, op.path + '/' + k, v);
    }
  }
  _receive(msg) {
    if (!msg || !msg.key) return;
    this._apply(msg.key, msg.op);
    this._notify();
  }
  _commit(op, sync = false) {
    const key = OP_PREFIX + this._stamp();
    this._apply(key, op);
    try { localStorage.setItem(key, JSON.stringify(op)); } catch (e) { console.warn(e); }
    this.chan && this.chan.postMessage({ key, op });
    if (!sync) setTimeout(() => this._notify(), 0); // async, like a real database
  }

  async init() {
    let uid = null;
    try { uid = sessionStorage.getItem('pm-local-uid'); } catch (e) { /* ignore */ }
    if (!uid) { uid = 'L' + Math.random().toString(36).slice(2, 10); try { sessionStorage.setItem('pm-local-uid', uid); } catch (e) { /* ignore */ } }
    this.uid = uid;
    return uid;
  }
  serverNow() { return Date.now(); }
  serverTimestamp() { return SV; }

  _copy(v) { return v == null ? null : JSON.parse(JSON.stringify(v)); }
  async get(path) { return this._copy(getAt(this.tree, path)); }
  async set(path, val) { this._commit({ kind: 'set', path, val: resolveSV(val) ?? null }); }
  async update(path, obj) { this._commit({ kind: 'update', path, val: resolveSV(obj) }); }
  async remove(path) { this._commit({ kind: 'set', path, val: null }); }
  async push(path, val) { const id = pushId(); await this.set(path + '/' + id, val); return id; }
  async transaction(path, fn) {
    const cur = this._copy(getAt(this.tree, path));
    const next = fn(cur);
    if (next === undefined) return { committed: false, value: cur };
    this._commit({ kind: 'set', path, val: resolveSV(next) });
    return { committed: true, value: next };
  }

  /** Value listener: cb(value) now and whenever it changes. */
  on(path, cb) {
    const sub = { path, cb, kind: 'value', last: undefined };
    this.subs.add(sub);
    setTimeout(() => this._fire(sub), 0);
    return () => this.subs.delete(sub);
  }
  /** cb(key, value) for every existing and new child. */
  onChildAdded(path, cb) {
    const sub = { path, cb, kind: 'child', seen: new Set() };
    this.subs.add(sub);
    setTimeout(() => this._fire(sub), 0);
    return () => this.subs.delete(sub);
  }
  _fire(sub) {
    if (!this.subs.has(sub)) return;
    const v = getAt(this.tree, sub.path);
    if (sub.kind === 'value') {
      const j = JSON.stringify(v);
      if (j === sub.last) return;
      sub.last = j;
      sub.cb(v === null ? null : JSON.parse(j));
    } else {
      if (!v || typeof v !== 'object') { sub.seen.clear(); return; }
      for (const k of Object.keys(v).sort()) {
        if (sub.seen.has(k)) continue;
        sub.seen.add(k);
        sub.cb(k, this._copy(v[k]));
      }
      for (const k of [...sub.seen]) if (!(k in v)) sub.seen.delete(k);
    }
  }
  _notify() { for (const s of [...this.subs]) this._fire(s); }

  onDisconnect(path, op, val) { this.disconnectOps.set(path, { op, val }); }
  cancelOnDisconnect(path) { this.disconnectOps.delete(path); }
  _runDisconnect() {
    for (const [path, { op, val }] of this.disconnectOps) {
      if (op === 'remove') this._commit({ kind: 'set', path, val: null }, true);
      else if (op === 'set') this._commit({ kind: 'set', path, val: resolveSV(val) }, true);
      else if (op === 'update') this._commit({ kind: 'update', path, val: resolveSV(val) }, true);
    }
  }

  onConnection(cb) {
    cb(navigator.onLine !== false);
    const on = () => cb(true), off = () => cb(false);
    window.addEventListener('online', on); window.addEventListener('offline', off);
    return () => { window.removeEventListener('online', on); window.removeEventListener('offline', off); };
  }

  /** Simulate a dropped connection (used by the test flow): runs onDisconnect ops. */
  simulateDisconnect() { this._runDisconnect(); }
}
