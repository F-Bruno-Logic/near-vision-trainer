// On-device storage (IndexedDB). Nothing leaves the device.
// Falls back to memory if IndexedDB is unavailable, so the app still runs.
//
// Stores:
//   settings      key -> value (calibration, preferences)
//   evaluations   one record per saved vision evaluation, keyed by an automatic id

const DB_NAME = 'near-vision-trainer';
const DB_VERSION = 2;
const SETTINGS = 'settings';
const EVALUATIONS = 'evaluations';

let dbPromise = null;
let usingMemory = false;
const memory = { settings: new Map(), evaluations: new Map(), nextId: 1 };

function open() {
  if (dbPromise) return dbPromise;
  dbPromise = new Promise((resolve, reject) => {
    if (!('indexedDB' in globalThis)) {
      reject(new Error('IndexedDB is not available'));
      return;
    }
    const req = indexedDB.open(DB_NAME, DB_VERSION);
    req.onupgradeneeded = () => {
      const db = req.result;
      if (!db.objectStoreNames.contains(SETTINGS)) db.createObjectStore(SETTINGS);
      if (!db.objectStoreNames.contains(EVALUATIONS)) {
        db.createObjectStore(EVALUATIONS, { keyPath: 'id', autoIncrement: true });
      }
    };
    req.onsuccess = () => {
      // If a newer version of the app opens the database elsewhere, let it upgrade.
      req.result.onversionchange = () => req.result.close();
      resolve(req.result);
    };
    req.onerror = () => reject(req.error);
    req.onblocked = () => reject(new Error('Storage is blocked by another tab'));
  }).catch((err) => {
    usingMemory = true;
    console.warn('Storage unavailable, using memory only:', err);
    return null;
  });
  return dbPromise;
}

// Run one request in a transaction. `withStore` gets the object store and returns a request.
// `fallback` does the same job on the in-memory copy.
function run(storeName, mode, withStore, fallback) {
  return open().then((db) => {
    if (!db) return fallback();
    return new Promise((resolve, reject) => {
      const tx = db.transaction(storeName, mode);
      const req = withStore(tx.objectStore(storeName));
      tx.oncomplete = () => resolve(req ? req.result : undefined);
      tx.onerror = () => reject(tx.error);
      tx.onabort = () => reject(tx.error);
    });
  });
}

export function get(key) {
  return run(SETTINGS, 'readonly', (s) => s.get(key), () => memory.settings.get(key));
}

export function set(key, value) {
  return run(SETTINGS, 'readwrite', (s) => s.put(value, key), () => { memory.settings.set(key, value); });
}

// Save an evaluation record. Resolves to its new id.
export function addEvaluation(record) {
  return run(EVALUATIONS, 'readwrite', (s) => s.add(record), () => {
    const id = memory.nextId++;
    memory.evaluations.set(id, { ...record, id });
    return id;
  });
}

// All saved evaluations, oldest first.
export async function listEvaluations() {
  const all = await run(EVALUATIONS, 'readonly', (s) => s.getAll(), () => [...memory.evaluations.values()]);
  return (all || []).sort((a, b) => a.startedAt.localeCompare(b.startedAt));
}

export function deleteEvaluation(id) {
  return run(EVALUATIONS, 'readwrite', (s) => s.delete(id), () => { memory.evaluations.delete(id); });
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
