/* API client with resilient offline outbox.
 *
 * Key guarantees:
 * - Works over plain HTTP on LAN (fallback UUID when crypto.randomUUID unavailable).
 * - Never discards queued gym sets on 401, 408, 429, or 5xx transient server errors.
 * - Offline undo cleanly pops matching queued sets instead of creating divergence.
 * - Notifies AppState when queued items drain so UI reconciles PRs & streaks. */

import { localApi } from './local/localApi.js';

export const IS_LOCAL = import.meta.env.VITE_LOCAL === '1';

const OUTBOX_KEY = 'ta_outbox';

const makeId = () =>
  (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function')
    ? crypto.randomUUID()
    : `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 10)}`;

const isOffline = err =>
  err instanceof TypeError || err?.name === 'AbortError' || !navigator.onLine;

const isRetryableStatus = status =>
  status === 401 || status === 408 || status === 429 || status >= 500;

function readOutbox() {
  try { return JSON.parse(localStorage.getItem(OUTBOX_KEY) || '[]'); } catch { return []; }
}
function writeOutbox(items) {
  try { localStorage.setItem(OUTBOX_KEY, JSON.stringify(items)); } catch { /* quota */ }
  notify();
}

const listeners = new Set();
const flushListeners = new Set();
const notify = () => { const n = readOutbox().length; listeners.forEach(fn => fn(n)); };

export function onOutboxChange(fn) {
  listeners.add(fn);
  fn(readOutbox().length);
  return () => listeners.delete(fn);
}
export function onFlushComplete(fn) {
  flushListeners.add(fn);
  return () => flushListeners.delete(fn);
}
export const outboxSize = () => readOutbox().length;

export function clearSwApiCache() {
  try {
    navigator.serviceWorker?.controller?.postMessage('clear-api-cache');
  } catch { /* ignore */ }
}

export function popQueuedLog(userId, dayId, exerciseId, date) {
  const items = readOutbox();
  const targetPath = `/users/${userId}/logs`;
  for (let i = items.length - 1; i >= 0; i--) {
    const it = items[i];
    if (it.path === targetPath && it.opts?.method === 'POST'
      && it.opts.body?.dayId === dayId
      && it.opts.body?.exerciseId === exerciseId
      && it.opts.body?.date === date) {
      items.splice(i, 1);
      writeOutbox(items);
      return true;
    }
  }
  return false;
}

export function clearUserOutbox(userId) {
  const prefix = `/users/${userId}/`;
  writeOutbox(readOutbox().filter(x => !String(x.path).startsWith(prefix)));
}

async function send(path, opts = {}) {
  const res = await fetch('/api' + path, {
    headers: opts.body ? { 'content-type': 'application/json' } : undefined,
    credentials: 'same-origin',
    ...opts,
    body: opts.body ? JSON.stringify(opts.body) : undefined,
  });
  if (res.status === 401) {
    clearSwApiCache();
    const err = new Error('Nicht angemeldet');
    err.status = 401;
    err.unauthorized = true;
    throw err;
  }
  if (!res.ok) {
    let msg = 'Serverfehler';
    try { msg = (await res.json()).error || msg; } catch { /* keep default */ }
    const err = new Error(msg);
    err.status = res.status;
    throw err;
  }
  return res.json();
}

const req = (path, opts) => send(path, opts);

async function queued(path, opts) {
  try {
    const out = await send(path, opts);
    flush();
    return out;
  } catch (err) {
    if (!isOffline(err) && !isRetryableStatus(err.status)) throw err;
    writeOutbox([...readOutbox(), { id: makeId(), ts: Date.now(), path, opts }]);
    const offline = new Error('Offline gespeichert — wird bei Verbindung übertragen');
    offline.queued = true;
    throw offline;
  }
}

let flushing = false;
export async function flush() {
  if (IS_LOCAL || flushing || !navigator.onLine) return;
  const items = readOutbox();
  if (!items.length) return;
  flushing = true;
  let syncedAny = false;
  try {
    for (const item of items) {
      try {
        await send(item.path, item.opts);
        syncedAny = true;
      } catch (err) {
        // Keep queued items on offline, auth drop (401), rate limit (429), or transient 5xx
        if (isOffline(err) || isRetryableStatus(err.status)) return;
        console.warn('Verworfener Offline-Eintrag (4xx):', item.path, err.message);
      }
      writeOutbox(readOutbox().filter(x => x.id !== item.id));
    }
  } finally {
    flushing = false;
    if (syncedAny) flushListeners.forEach(fn => fn());
  }
}

if (typeof window !== 'undefined') {
  window.addEventListener('online', flush);
  window.addEventListener('focus', flush);
  flush();
}

const serverApi = {
  me: () => req('/auth/me'),
  login: (name, password) => req('/auth/login', { method: 'POST', body: { name, password } }),
  logout: () => req('/auth/logout', { method: 'POST' }),
  setup: passwords => req('/auth/setup', { method: 'POST', body: { passwords } }),
  changePassword: (currentPassword, newPassword) =>
    req('/auth/password', { method: 'POST', body: { currentPassword, newPassword } }),

  users: () => req('/users'),
  switchUser: id => {
    try { localStorage.setItem('ta_user_id', String(id)); } catch { /* quota */ }
    return Promise.resolve();
  },
  createUser: (name, color, password, template) =>
    req('/users', { method: 'POST', body: { name, color, password, template } }),
  updateProfile: (id, patch) => req(`/users/${id}/profile`, { method: 'PUT', body: patch }),
  deleteUser: id => req(`/users/${id}`, { method: 'DELETE' }),
  state: id => req(`/users/${id}/state`),
  savePlan: (id, days) => req(`/users/${id}/plan`, { method: 'PUT', body: { days } }),
  applyTemplate: (id, template) => req(`/users/${id}/plan/template`, { method: 'POST', body: { template } }),
  planDefaults: id => req(`/users/${id}/plan/defaults`),
  saveWeek: (id, week) => req(`/users/${id}/week`, { method: 'PUT', body: { week } }),

  logSet: (id, dayId, exerciseId, kg, reps, date, setType = 'working', rir = null) =>
    queued(`/users/${id}/logs`, { method: 'POST', body: { dayId, exerciseId, kg, reps, date, setType, rir } }),
  updateLogSet: (id, logId, patch) =>
    req(`/users/${id}/logs/${logId}`, { method: 'PATCH', body: patch }),
  deleteLogSet: (id, logId) =>
    req(`/users/${id}/logs/${logId}`, { method: 'DELETE' }),
  saveNote: (id, dayId, exerciseId, note) =>
    queued(`/users/${id}/notes`, { method: 'PUT', body: { dayId, exerciseId, note } }),
  addWeight: (id, kg, date) =>
    queued(`/users/${id}/weights`, { method: 'POST', body: { kg, date } }),
  addMeasurement: (id, waistCm, date) =>
    queued(`/users/${id}/measurements`, { method: 'POST', body: { waistCm, date } }),
  deleteMeasurement: (id, date) =>
    req(`/users/${id}/measurements/${date}`, { method: 'DELETE' }),
  addNutritionLog: (id, entry) =>
    queued(`/users/${id}/nutrition`, { method: 'POST', body: entry }),
  deleteNutritionLog: (id, entryId) =>
    req(`/users/${id}/nutrition/${entryId}`, { method: 'DELETE' }),
  nutritionHistory: (id, days = 14) =>
    req(`/users/${id}/nutrition/history?days=${days}`),
  copyYesterdayNutrition: (id, date) =>
    req(`/users/${id}/nutrition/copy-yesterday`, { method: 'POST', body: { date } }),

  // Foods DB (BLS + Open Food Facts DE) & Hybrid Camera AI
  foodsSearch: (q, localOnly = false) =>
    req(`/foods/search?q=${encodeURIComponent(q || '')}${localOnly ? '&local=1' : ''}`),
  foodByBarcode: code => req(`/foods/barcode/${encodeURIComponent(code)}`),
  createFood: (id, food) => req(`/users/${id}/foods`, { method: 'POST', body: food }),
  analyzeFoodPhoto: (id, payload) =>
    req(`/users/${id}/nutrition/analyze-photo`, { method: 'POST', body: payload }),

  // GPS Running / Cardio Activities, Routes & Shoes
  activities: id => req(`/users/${id}/activities`),
  activityDetail: (id, activityId) => req(`/users/${id}/activities/${activityId}`),
  saveActivity: (id, activity) => req(`/users/${id}/activities`, { method: 'POST', body: activity }),
  deleteActivity: (id, activityId) => req(`/users/${id}/activities/${activityId}`, { method: 'DELETE' }),
  routes: id => req(`/users/${id}/routes`),
  saveRoute: (id, route) => req(`/users/${id}/routes`, { method: 'POST', body: route }),
  deleteRoute: (id, routeId) => req(`/users/${id}/routes/${routeId}`, { method: 'DELETE' }),
  shoes: id => req(`/users/${id}/shoes`),
  createShoe: (id, shoe) => req(`/users/${id}/shoes`, { method: 'POST', body: shoe }),
  updateShoe: (id, shoeId, patch) => req(`/users/${id}/shoes/${shoeId}`, { method: 'PATCH', body: patch }),
  deleteShoe: (id, shoeId) => req(`/users/${id}/shoes/${shoeId}`, { method: 'DELETE' }),

  // Hermes Bridge & Athlete Intelligence Coach
  coachContext: id => req(`/users/${id}/coach-context`),
  proposals: id => req(`/users/${id}/proposals`),
  applyProposal: (id, proposalId) => req(`/users/${id}/proposals/${proposalId}/apply`, { method: 'POST' }),
  dismissProposal: (id, proposalId) => req(`/users/${id}/proposals/${proposalId}/dismiss`, { method: 'POST' }),
  applyCoachAction: (id, kind, payload) =>
    req(`/users/${id}/coach/apply-action`, { method: 'POST', body: { kind, payload } }),
  coachChat: (id, message, sessionId) =>
    req(`/users/${id}/coach/chat`, { method: 'POST', body: { message, sessionId } }),
  kellyMessages: id => req(`/users/${id}/kelly/messages`),
  clearKellyMessages: id => req(`/users/${id}/kelly/messages`, { method: 'DELETE' }),
  kellyContext: id => req(`/users/${id}/kelly/context`),
  kellyReadDoc: (id, filename) => req(`/users/${id}/kelly/context/${encodeURIComponent(filename)}`),
  kellySaveDoc: (id, filename, content) =>
    req(`/users/${id}/kelly/context`, { method: 'POST', body: { filename, content } }),
  tokens: id => req(`/users/${id}/tokens`),
  createToken: (id, name) => req(`/users/${id}/tokens`, { method: 'POST', body: { name } }),
  revokeToken: (id, tokenId) => req(`/users/${id}/tokens/${tokenId}`, { method: 'DELETE' }),
  setHabit: (id, date, key, value) =>
    queued(`/users/${id}/habits/${date}`, { method: 'PUT', body: { key, value } }),
  addSession: (id, session) => queued(`/users/${id}/sessions`, { method: 'POST', body: session }),

  saveDailyCheckin: (id, date, patch) =>
    queued(`/users/${id}/daily/${date}`, { method: 'PUT', body: patch }),
  saveWorkoutFeedback: (id, payload) =>
    queued(`/users/${id}/workout-feedback`, { method: 'PUT', body: payload }),
  listSavedMeals: id => req(`/users/${id}/saved-meals`),
  saveMealTemplate: (id, meal) => req(`/users/${id}/saved-meals`, { method: 'POST', body: meal }),
  deleteSavedMeal: (id, mealId) =>
    req(`/users/${id}/saved-meals/${encodeURIComponent(mealId)}`, { method: 'DELETE' }),
  dbHealth: () => req('/health'),

  undoSet: (id, dayId, exerciseId, date) => {
    const qs = new URLSearchParams({ dayId, exerciseId });
    if (date) qs.set('date', date);
    return req(`/users/${id}/logs/last?${qs.toString()}`, { method: 'DELETE' });
  },

  stats: (id, weeks = 12) => req(`/users/${id}/stats?weeks=${weeks}`),
  analytics: (id, weeks = 12) => req(`/users/${id}/analytics?weeks=${weeks}`),
  workouts: (id, limit = 60) => req(`/users/${id}/workouts?limit=${limit}`),
  calendar: (id, month) => req(`/users/${id}/calendar?month=${month}`),
  importBackup: (id, data) => req(`/users/${id}/import`, { method: 'POST', body: data }),
  async exportBlob(id) {
    const res = await fetch(`/api/users/${id}/export`, { credentials: 'same-origin' });
    if (!res.ok) throw new Error('Export fehlgeschlagen');
    return res.blob();
  },
  async exportCsvBlob(id) {
    const res = await fetch(`/api/users/${id}/export.csv`, { credentials: 'same-origin' });
    if (!res.ok) throw new Error('CSV-Export fehlgeschlagen');
    return res.blob();
  },
};

export const api = IS_LOCAL ? localApi : serverApi;
