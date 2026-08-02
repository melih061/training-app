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

const KEY = 'ta_local_v1';

const blankData = () => ({
  users: [],
  plans: {},        // userId -> days[]
  planDefaults: {},
  weeks: {},        // userId -> [{dow, id}]
  setLogs: {},      // userId -> [{day_id, exercise_id, date, kg, reps, ts}]
  notes: {},        // userId -> [{day_id, exercise_id, note}]
  weights: {},      // userId -> [{date, kg}]
  habits: {},       // userId -> [{date, key, value}]
  sessions: {},     // userId -> [{id, date, day_id, ...}]
  activeUserId: null,
  nextId: 1,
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

function write(data) {
  cache = data;
  try {
    localStorage.setItem(KEY, JSON.stringify(data));
  } catch (e) {
    // quota exceeded is the realistic failure here, and silently losing a set
    // would be worse than a visible error
    throw new Error('Speicher voll — bitte alte Daten exportieren und Browserdaten aufräumen');
  }
  return data;
}

function seed() {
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
    data.habits[id] = []; data.sessions[id] = [];
  }
  data.activeUserId = data.users[0]?.id ?? null;
  return write(data);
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
  for (const k of ['setLogs', 'notes', 'weights', 'habits', 'sessions']) {
    data[k][userId] ??= [];
  }
  return data;
}

/* Wipes everything and re-seeds — used by "Daten zurücksetzen". */
export function resetAll() {
  cache = null;
  localStorage.removeItem(KEY);
  return seed();
}
