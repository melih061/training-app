/* Zero-dependency browser IndexedDB wrapper for persistent local storage.
 * Database: training_app_db (schema v1)
 * Object stores:
 *   - kv_snapshot      (keyPath: 'key') — full structured snapshot under 'main_v1'
 *   - daily_checkins   (keyPath: 'pk')  — `${userId}_${date}`
 *   - workout_feedback (keyPath: 'pk')  — `${userId}_${date}_${dayId}`
 *   - saved_meals      (keyPath: 'pk')  — `${userId}_${id}`
 *
 * All operations fail gracefully (never throw unhandled rejections) in SSR,
 * private browsing modes, or environments where IndexedDB is unavailable. */

const DB_NAME = 'training_app_db';
const DB_VERSION = 1;
const SNAPSHOT_STORE = 'kv_snapshot';
const SNAPSHOT_KEY = 'main_v1';
const ALL_STORES = [SNAPSHOT_STORE, 'daily_checkins', 'workout_feedback', 'saved_meals'];

let dbPromise = null;

export function isIdbAvailable() {
  try {
    return typeof globalThis !== 'undefined' && typeof globalThis.indexedDB !== 'undefined' && globalThis.indexedDB !== null;
  } catch {
    return false;
  }
}

export function getIdbStatus() {
  return {
    engine: 'indexeddb',
    dbName: DB_NAME,
    schemaVersion: DB_VERSION,
    available: isIdbAvailable(),
  };
}

function openDb() {
  if (!isIdbAvailable()) return Promise.resolve(null);
  if (dbPromise) return dbPromise;

  dbPromise = new Promise(resolve => {
    try {
      const req = globalThis.indexedDB.open(DB_NAME, DB_VERSION);
      req.onupgradeneeded = () => {
        const db = req.result;
        if (!db.objectStoreNames.contains(SNAPSHOT_STORE)) {
          db.createObjectStore(SNAPSHOT_STORE, { keyPath: 'key' });
        }
        if (!db.objectStoreNames.contains('daily_checkins')) {
          db.createObjectStore('daily_checkins', { keyPath: 'pk' });
        }
        if (!db.objectStoreNames.contains('workout_feedback')) {
          db.createObjectStore('workout_feedback', { keyPath: 'pk' });
        }
        if (!db.objectStoreNames.contains('saved_meals')) {
          db.createObjectStore('saved_meals', { keyPath: 'pk' });
        }
      };
      req.onsuccess = () => {
        const db = req.result;
        db.onclose = () => { dbPromise = null; };
        db.onversionchange = () => {
          try { db.close(); } catch { /* ignore */ }
          dbPromise = null;
        };
        resolve(db);
      };
      req.onerror = () => {
        dbPromise = null;
        resolve(null);
      };
      req.onblocked = () => {
        dbPromise = null;
        resolve(null);
      };
    } catch {
      dbPromise = null;
      resolve(null);
    }
  });

  return dbPromise;
}

export async function idbSaveSnapshot(data) {
  if (!data || typeof data !== 'object') return false;
  const db = await openDb();
  if (!db) return false;

  const updatedAt = Number.isFinite(data.updatedAt) && data.updatedAt > 0 ? data.updatedAt : Date.now();
  const payload = { ...data, updatedAt };

  return new Promise(resolve => {
    try {
      const tx = db.transaction(SNAPSHOT_STORE, 'readwrite');
      tx.objectStore(SNAPSHOT_STORE).put({ key: SNAPSHOT_KEY, data: payload, updatedAt });
      tx.oncomplete = () => resolve(true);
      tx.onerror = () => resolve(false);
      tx.onabort = () => resolve(false);
    } catch {
      resolve(false);
    }
  });
}

export async function idbLoadSnapshot() {
  const db = await openDb();
  if (!db) return null;

  return new Promise(resolve => {
    try {
      const tx = db.transaction(SNAPSHOT_STORE, 'readonly');
      const req = tx.objectStore(SNAPSHOT_STORE).get(SNAPSHOT_KEY);
      req.onsuccess = () => {
        const rec = req.result;
        if (!rec || !rec.data || typeof rec.data !== 'object') {
          resolve(null);
          return;
        }
        const updatedAt = Number.isFinite(rec.data.updatedAt) ? rec.data.updatedAt : (Number(rec.updatedAt) || 0);
        resolve({ ...rec.data, updatedAt });
      };
      req.onerror = () => resolve(null);
      tx.onabort = () => resolve(null);
    } catch {
      resolve(null);
    }
  });
}

export async function idbPut(storeName, record) {
  if (!ALL_STORES.includes(storeName) || !record || typeof record !== 'object') return false;
  const db = await openDb();
  if (!db) return false;

  return new Promise(resolve => {
    try {
      const tx = db.transaction(storeName, 'readwrite');
      tx.objectStore(storeName).put(record);
      tx.oncomplete = () => resolve(true);
      tx.onerror = () => resolve(false);
      tx.onabort = () => resolve(false);
    } catch {
      resolve(false);
    }
  });
}

export async function idbDelete(storeName, key) {
  if (!ALL_STORES.includes(storeName) || key === undefined || key === null) return false;
  const db = await openDb();
  if (!db) return false;

  return new Promise(resolve => {
    try {
      const tx = db.transaction(storeName, 'readwrite');
      tx.objectStore(storeName).delete(key);
      tx.oncomplete = () => resolve(true);
      tx.onerror = () => resolve(false);
      tx.onabort = () => resolve(false);
    } catch {
      resolve(false);
    }
  });
}

export async function idbGetAllByPrefix(storeName, prefix) {
  if (!ALL_STORES.includes(storeName)) return [];
  const db = await openDb();
  if (!db) return [];

  const safePrefix = String(prefix ?? '');
  return new Promise(resolve => {
    try {
      const tx = db.transaction(storeName, 'readonly');
      const store = tx.objectStore(storeName);
      const range = safePrefix && typeof globalThis.IDBKeyRange !== 'undefined'
        ? globalThis.IDBKeyRange.bound(safePrefix, `${safePrefix}\uffff`)
        : undefined;
      const req = range ? store.getAll(range) : store.getAll();
      req.onsuccess = () => resolve(Array.isArray(req.result) ? req.result : []);
      req.onerror = () => resolve([]);
      tx.onabort = () => resolve([]);
    } catch {
      resolve([]);
    }
  });
}

export async function idbClearAll() {
  const db = await openDb();
  if (!db) return false;

  return new Promise(resolve => {
    try {
      const tx = db.transaction(ALL_STORES, 'readwrite');
      for (const name of ALL_STORES) {
        if (db.objectStoreNames.contains(name)) {
          tx.objectStore(name).clear();
        }
      }
      tx.oncomplete = () => resolve(true);
      tx.onerror = () => resolve(false);
      tx.onabort = () => resolve(false);
    } catch {
      resolve(false);
    }
  });
}
