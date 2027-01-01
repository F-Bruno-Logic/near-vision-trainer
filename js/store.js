// On-device storage (IndexedDB). Nothing leaves the device.
// Falls back to memory if IndexedDB is unavailable, so the app still runs.

const DB_NAME = 'near-vision-trainer';
const DB_VERSION = 1;
const STORE = 'settings';

let dbPromise = null;
const memory = new Map();
let usingMemory = false;

function open() {
  if (dbPromise) return dbPromise;
  dbPromise = new Promise((resolve, reject) => {
    if (!('indexedDB' in globalThis)) {
      reject(new Error('IndexedDB is not available'));
      return;
    }
    const req = indexedDB.open(DB_NAME, DB_VERSION);
    req.onupgradeneeded = () => {
      if (!req.result.objectStoreNames.contains(STORE)) req.result.createObjectStore(STORE);
    };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
    req.onblocked = () => reject(new Error('Storage is blocked by another tab'));
  }).catch((err) => {
    usingMemory = true;
    console.warn('Storage unavailable, using memory only:', err);
    return null;
  });
  return dbPromise;
}

function run(mode, fn) {
  return open().then((db) => {
    if (!db) return fn(null);
    return new Promise((resolve, reject) => {
      const tx = db.transaction(STORE, mode);
      const req = fn(tx.objectStore(STORE));
      tx.oncomplete = () => resolve(req ? req.result : undefined);
      tx.onerror = () => reject(tx.error);
      tx.onabort = () => reject(tx.error);
    });
  });
}

export function get(key) {
  return run('readonly', (s) => (s ? s.get(key) : memory.get(key)));
}

export function set(key, value) {
  return run('readwrite', (s) => (s ? s.put(value, key) : void memory.set(key, value)));
}

export function isMemoryOnly() {
  return usingMemory;
}

// Ask the browser not to clear this site's data when storage runs low.
export async function requestPersistence() {
  if (!navigator.storage || !navigator.storage.persist) return null;
  try {
    return await navigator.storage.persist();
  } catch {
    return null;
  }
}

export async function isPersisted() {
  if (!navigator.storage || !navigator.storage.persisted) return null;
  try {
    return await navigator.storage.persisted();
  } catch {
    return null;
  }
}
