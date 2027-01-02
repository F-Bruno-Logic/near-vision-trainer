// On-device storage (IndexedDB). Nothing leaves the device.
// Falls back to memory if IndexedDB is unavailable, so the app still runs.
//
// Stores:
//   settings      key -> value (calibration, preferences)
//   evaluations   one record per saved vision evaluation, keyed by an automatic id
//   sessions      one record per finished training session, keyed by an automatic id
//
// A training session that was paused part-way is kept under the settings key
// 'session-in-progress' until it is finished or discarded.

const DB_NAME = 'near-vision-trainer';
const DB_VERSION = 3;
const SETTINGS = 'settings';
const EVALUATIONS = 'evaluations';
const SESSIONS = 'sessions';
const IN_PROGRESS = 'session-in-progress';

let dbPromise = null;
let usingMemory = false;
const memory = { settings: new Map(), evaluations: new Map(), sessions: new Map(), nextId: 1 };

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
      if (!db.objectStoreNames.contains(SESSIONS)) {
        db.createObjectStore(SESSIONS, { keyPath: 'id', autoIncrement: true });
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

// The flashed crowded-letter tests are kept beside the evaluations, told apart by kind.
const CROWDED_KIND = 'crowded-letters';

async function allEvaluationRecords() {
  const all = await run(EVALUATIONS, 'readonly', (s) => s.getAll(), () => [...memory.evaluations.values()]);
  return (all || []).sort((a, b) => a.startedAt.localeCompare(b.startedAt));
}

// All saved evaluations (the three baseline tests), oldest first.
export async function listEvaluations() {
  return (await allEvaluationRecords()).filter((r) => r.kind !== CROWDED_KIND);
}

// Save a flashed crowded-letter test. Resolves to its new id.
export function addCrowdedTest(record) {
  return addEvaluation({ ...record, kind: CROWDED_KIND });
}

// All saved flashed crowded-letter tests, oldest first.
export async function listCrowdedTests() {
  return (await allEvaluationRecords()).filter((r) => r.kind === CROWDED_KIND);
}

export function deleteEvaluation(id) {
  return run(EVALUATIONS, 'readwrite', (s) => s.delete(id), () => { memory.evaluations.delete(id); });
}

// Save a finished training session. Resolves to its new id.
export function addSession(record) {
  return run(SESSIONS, 'readwrite', (s) => s.add(record), () => {
    const id = memory.nextId++;
    memory.sessions.set(id, { ...record, id });
    return id;
  });
}

// All saved training sessions, oldest first.
export async function listSessions() {
  const all = await run(SESSIONS, 'readonly', (s) => s.getAll(), () => [...memory.sessions.values()]);
  return (all || []).sort((a, b) => a.startedAt.localeCompare(b.startedAt));
}

export function deleteSession(id) {
  return run(SESSIONS, 'readwrite', (s) => s.delete(id), () => { memory.sessions.delete(id); });
}

// The paused session, or null.
export async function getSessionInProgress() {
  return (await get(IN_PROGRESS)) || null;
}

export function setSessionInProgress(state) {
  return set(IN_PROGRESS, state);
}

export function clearSessionInProgress() {
  return set(IN_PROGRESS, null);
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

// --- backup ----------------------------------------------------------------------------

// Everything that is saved: { settings: { key: value }, evaluations: [...], sessions: [...] }.
export async function exportAll() {
  const db = await open();
  if (!db) {
    return {
      settings: Object.fromEntries(memory.settings),
      evaluations: [...memory.evaluations.values()],
      sessions: [...memory.sessions.values()],
    };
  }
  return new Promise((resolve, reject) => {
    const tx = db.transaction([SETTINGS, EVALUATIONS, SESSIONS], 'readonly');
    const keys = tx.objectStore(SETTINGS).getAllKeys();
    const values = tx.objectStore(SETTINGS).getAll();
    const evaluations = tx.objectStore(EVALUATIONS).getAll();
    const sessions = tx.objectStore(SESSIONS).getAll();
    tx.oncomplete = () => {
      const settings = {};
      keys.result.forEach((key, i) => { settings[String(key)] = values.result[i]; });
      resolve({ settings, evaluations: evaluations.result, sessions: sessions.result });
    };
    tx.onerror = () => reject(tx.error);
    tx.onabort = () => reject(tx.error);
  });
}

// Replace everything that is saved with the contents of a backup. All or nothing.
export async function importAll(data) {
  const db = await open();
  if (!db) {
    memory.settings = new Map(Object.entries(data.settings));
    memory.evaluations = new Map(data.evaluations.map((r) => [r.id, r]));
    memory.sessions = new Map(data.sessions.map((r) => [r.id, r]));
    memory.nextId = Math.max(0, ...data.evaluations.map((r) => r.id || 0), ...data.sessions.map((r) => r.id || 0)) + 1;
    return;
  }
  await new Promise((resolve, reject) => {
    const tx = db.transaction([SETTINGS, EVALUATIONS, SESSIONS], 'readwrite');
    const settings = tx.objectStore(SETTINGS);
    const evaluations = tx.objectStore(EVALUATIONS);
    const sessions = tx.objectStore(SESSIONS);
    settings.clear();
    evaluations.clear();
    sessions.clear();
    for (const [key, value] of Object.entries(data.settings)) settings.put(value, key);
    // A record without an id gets a new one.
    for (const r of data.evaluations) evaluations.put(r);
    for (const r of data.sessions) sessions.put(r);
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error);
    tx.onabort = () => reject(tx.error || new Error('The backup could not be put back'));
  });
}
