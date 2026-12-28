/* Browser-only data store for the static (GitHub Pages) build.
 *
 * Replaces the SQLite backend with localStorage. Rows are kept in exactly the
 * shapes the server produced, so everything in shared/ works unchanged — the
 * analytics you see here are computed by the same code the server runs, not a
 * second implementation that could drift.
 *
 * Trade-off, stated plainly: data lives in this browser only. No login, no sync
 * between devices, and clearing site data wipes it. The JSON export in
 * Fortschritt → Daten is the backup. */

import { SEED_USERS } from '../../../shared/seed-data.js';
import { idbClearAll, idbLoadSnapshot, idbSaveSnapshot, isIdbAvailable } from './idb.js';

const KEY = 'ta_local_v1';

const blankData = () => ({
  users: [],
  plans: {},        // userId -> days[]
  planDefaults: {},
  weeks: {},        // userId -> [{dow, id}]
  setLogs: {},      // userId -> [{day_id, exercise_id, date, kg, reps, ts}]
  notes: {},        // userId -> [{day_id, exercise_id, note}]
  weights: {},      // userId -> [{date, kg}]
  measurements: {}, // userId -> [{date, waist_cm}]
  nutritionLogs: {},// userId -> [{id, date, meal_key, label, kcal, prot, carb, fat, ts}]
  foods: [],        // custom local foods
  activities: {},   // userId -> GPS activities
  routes: {},       // userId -> saved map routes
  shoes: {},        // userId -> running shoes
  proposals: {},    // userId -> coach proposals
  habits: {},       // userId -> [{date, key, value}]
  sessions: {},     // userId -> [{id, date, day_id, ...}]
  dailyCheckins: {},   // userId -> [{date, waterMl, sleepH, energy, soreness, updatedAt}]
  workoutFeedback: {}, // userId -> [{date, dayId, pump, fatigue, ts}]
  savedMeals: {},      // userId -> [{id, name, mealKey, kcal, prot, carb, fat, grams, createdAt}]
  kellyMessages: {},   // userId -> [{id, role, content, source, actions, matchedDocs, ts}]
  kellyDocs: {},       // userId -> [{filename, title, content, preview, sizeBytes, updatedAt, injectable}]
  activeUserId: null,
  nextId: 1,
  updatedAt: 0,
});

let cache = null;

function read() {
  if (cache) return cache;
  try {
    const raw = localStorage.getItem(KEY);
    cache = raw ? { ...blankData(), ...JSON.parse(raw) } : null;
  } catch {
    cache = null;
  }
  if (!cache) cache = seed();
  return cache;
}

export async function hydrateStoreFromIdb() {
  let localData = null;
  try {
    const raw = localStorage.getItem(KEY);
    localData = raw ? JSON.parse(raw) : null;
  } catch {
    localData = null;
  }

  if (isIdbAvailable()) {
    const idbSnap = await idbLoadSnapshot();
    if (idbSnap && typeof idbSnap === 'object' && Array.isArray(idbSnap.users)) {
      const localTs = Number(localData?.updatedAt) || 0;
      const idbTs = Number(idbSnap.updatedAt) || 0;
      if (!localData || idbTs > localTs) {
        cache = { ...blankData(), ...idbSnap };
        try {
          localStorage.setItem(KEY, JSON.stringify(cache));
        } catch { /* quota or private mode — IndexedDB keeps authoritative copy */ }
        return cache;
      }
    }
  }

  if (localData) {
    cache = { ...blankData(), ...localData };
    return cache;
  }
  return null;
}

function write(data, mirrorIdb = true) {
  data.updatedAt = Date.now();
  cache = data;
  try {
    localStorage.setItem(KEY, JSON.stringify(data));
  } catch {
    if (!isIdbAvailable()) {
      // quota exceeded is the realistic failure here, and silently losing a set
      // would be worse than a visible error
      throw new Error('Speicher voll — bitte alte Daten exportieren und Browserdaten aufräumen');
    }
  }
  if (mirrorIdb && isIdbAvailable()) {
    idbSaveSnapshot(data);
  }
  return data;
}

function seed(mirrorIdb = true) {
  const data = blankData();
  for (const u of SEED_USERS) {
    const id = data.nextId++;
    data.users.push({
      id, name: u.name, color: u.color, subtitle: u.subtitle,
      startWeight: u.startWeight, goalWeight: u.goalWeight, macros: u.macros,
    });
    data.plans[id] = structuredClone(u.days);
    data.planDefaults[id] = structuredClone(u.days);
    data.weeks[id] = structuredClone(u.week);
    data.setLogs[id] = []; data.notes[id] = []; data.weights[id] = [];
    data.measurements[id] = []; data.nutritionLogs[id] = [];
    data.activities[id] = []; data.routes[id] = []; data.shoes[id] = []; data.proposals[id] = [];
    data.habits[id] = []; data.sessions[id] = [];
    data.dailyCheckins[id] = []; data.workoutFeedback[id] = []; data.savedMeals[id] = [];
    data.kellyMessages[id] = []; data.kellyDocs[id] = [];
  }
  data.activeUserId = data.users[0]?.id ?? null;
  return write(data, mirrorIdb);
}

/* ── accessors ─────────────────────────────────────────────────────────── */

export const getData = () => read();
export const save = data => write(data);

export function update(fn) {
  const data = read();
  const next = fn(data) ?? data;
  return write(next);
}

export const activeUser = () => {
  const d = read();
  return d.users.find(u => u.id === d.activeUserId) ?? d.users[0] ?? null;
};

export function ensureBuckets(data, userId) {
  for (const k of ['setLogs', 'notes', 'weights', 'measurements', 'nutritionLogs', 'habits', 'sessions', 'dailyCheckins', 'workoutFeedback', 'savedMeals', 'kellyMessages', 'kellyDocs']) {
    data[k] ??= {};
    data[k][userId] ??= [];
  }
  return data;
}

/* Wipes everything and re-seeds — used by "Daten zurücksetzen". */
export function resetAll() {
  cache = null;
  try { localStorage.removeItem(KEY); } catch { /* ignore */ }
  const fresh = seed(false);
  if (isIdbAvailable()) {
    idbClearAll().then(() => idbSaveSnapshot(fresh)).catch(() => {});
  }
  return fresh;
}
