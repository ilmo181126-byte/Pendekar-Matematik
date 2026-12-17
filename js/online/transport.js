// Picks the transport: Firebase when js/online/firebase-config.js is filled in, the local BroadcastChannel
// test transport with ?transport=local (or when Firebase isn't configured and ?transport=local is given).
//
// Transport interface (both implementations):
//   init() → uid            serverNow() → ms            serverTimestamp() → placeholder
//   get(path)  set(path, v)  update(path, obj)  remove(path)  push(path, v) → key
//   transaction(path, fn) → {committed, value}
//   on(path, cb(value)) → unsubscribe          onChildAdded(path, cb(key, value)) → unsubscribe
//   onDisconnect(path, 'set'|'update'|'remove', value)   cancelOnDisconnect(path)
//   onConnection(cb(connected)) → unsubscribe
import { isFirebaseConfigured } from './firebase-config.js';

let transport = null;

export function wantedTransport() {
  const p = new URLSearchParams(location.search).get('transport');
  if (p === 'local') return 'local';
  if (isFirebaseConfigured()) return 'firebase';
  return null;
}

export async function getTransport() {
  if (transport) return transport;
  const kind = wantedTransport();
  if (!kind) return null;
  let tr;
  if (kind === 'local') {
    const { LocalTransport } = await import('./transport-local.js');
    tr = new LocalTransport();
  } else {
    const { FirebaseTransport } = await import('./transport-firebase.js');
    tr = new FirebaseTransport();
  }
  await tr.init(); // only keep it once it works, so "Cuba lagi" really retries
  transport = tr;
  return transport;
}
