/* API client with an offline outbox.
 *
 * Gyms have bad signal. Without this, a set logged in a basement failed, the
 * optimistic entry was rolled back and the set was simply gone. Writes that
 * fail for network reasons are now persisted to localStorage and replayed in
 * order once the connection returns — including across an app restart.
 *
 * Only writes that are safe to replay late are queued: every one of them
 * carries its own date, or is an idempotent upsert. Ordering-sensitive or
 * destructive calls (undo, plan edits, deletes) are never queued — replaying
 * those out of order could remove the wrong row. */

import { localApi } from './local/localApi.js';

/* The static GitHub Pages build has no backend, so every call is served from
   localStorage instead. Switched at build time by VITE_LOCAL=1 — nothing in
   the components changes, both implementations expose the same methods. */
export const IS_LOCAL = import.meta.env.VITE_LOCAL === '1';

const OUTBOX_KEY = 'ta_outbox';

const isOffline = err =>
  err instanceof TypeError || err?.name === 'AbortError' || !navigator.onLine;

function readOutbox() {
  try { return JSON.parse(localStorage.getItem(OUTBOX_KEY) || '[]'); } catch { return []; }
}
function writeOutbox(items) {
  try { localStorage.setItem(OUTBOX_KEY, JSON.stringify(items)); } catch { /* quota */ }
  notify();
}

const listeners = new Set();
const notify = () => { const n = readOutbox().length; listeners.forEach(fn => fn(n)); };
export function onOutboxChange(fn) {
  listeners.add(fn);
  fn(readOutbox().length);
  return () => listeners.delete(fn);
}
export const outboxSize = () => readOutbox().length;

async function send(path, opts = {}) {
  const res = await fetch('/api' + path, {
    headers: opts.body ? { 'content-type': 'application/json' } : undefined,
    credentials: 'same-origin',   // carry the session cookie
    ...opts,
    body: opts.body ? JSON.stringify(opts.body) : undefined,
  });
  /* A dropped session must not look like a normal error: the app has to fall
     back to the login screen rather than showing a toast for every request. */
  if (res.status === 401) {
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

/* Queued write: try now, park it on network failure. A real server rejection
   (4xx) is NOT queued — replaying it would fail forever. */
async function queued(path, opts) {
  try {
    const out = await send(path, opts);
    flush();
    return out;
  } catch (err) {
    if (!isOffline(err)) throw err;
    writeOutbox([...readOutbox(), { id: crypto.randomUUID(), ts: Date.now(), path, opts }]);
    const offline = new Error('Offline gespeichert — wird bei Verbindung übertragen');
    offline.queued = true;
    throw offline;
  }
}

let flushing = false;
export async function flush() {
  // the static build writes straight to localStorage, so nothing ever queues
  if (IS_LOCAL || flushing || !navigator.onLine) return;
  const items = readOutbox();
  if (!items.length) return;
  flushing = true;
  try {
    for (const item of items) {
      try {
        await send(item.path, item.opts);
      } catch (err) {
        // still offline: stop and keep the rest for the next attempt
        if (isOffline(err)) return;
        // server refused it permanently — drop it rather than retry forever
        console.warn('Verworfener Offline-Eintrag:', item.path, err.message);
      }
      writeOutbox(readOutbox().filter(x => x.id !== item.id));
    }
  } finally {
    flushing = false;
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
  createUser: (name, color, password) =>
    req('/users', { method: 'POST', body: { name, color, password } }),
  updateProfile: (id, patch) => req(`/users/${id}/profile`, { method: 'PUT', body: patch }),
  deleteUser: id => req(`/users/${id}`, { method: 'DELETE' }),
  state: id => req(`/users/${id}/state`),
  savePlan: (id, days) => req(`/users/${id}/plan`, { method: 'PUT', body: { days } }),
  planDefaults: id => req(`/users/${id}/plan/defaults`),
  saveWeek: (id, week) => req(`/users/${id}/week`, { method: 'PUT', body: { week } }),

  /* queued — each carries its date so a late replay lands on the right day */
  logSet: (id, dayId, exerciseId, kg, reps, date) =>
    queued(`/users/${id}/logs`, { method: 'POST', body: { dayId, exerciseId, kg, reps, date } }),
  saveNote: (id, dayId, exerciseId, note) =>
    queued(`/users/${id}/notes`, { method: 'PUT', body: { dayId, exerciseId, note } }),
  addWeight: (id, kg, date) =>
    queued(`/users/${id}/weights`, { method: 'POST', body: { kg, date } }),
  setHabit: (id, date, key, value) =>
    queued(`/users/${id}/habits/${date}`, { method: 'PUT', body: { key, value } }),
  addSession: (id, session) => queued(`/users/${id}/sessions`, { method: 'POST', body: session }),

  /* not queued: order matters or the call is destructive */
  undoSet: (id, dayId, exerciseId) =>
    req(`/users/${id}/logs/last?dayId=${encodeURIComponent(dayId)}&exerciseId=${encodeURIComponent(exerciseId)}`, { method: 'DELETE' }),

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
};

export const api = IS_LOCAL ? localApi : serverApi;
