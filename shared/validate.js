/* Input validation shared by the routes.
   Every helper either returns clean data or throws BadRequest, which index.js
   turns into a 400 with the German message. Without this the API happily stored
   junk (dow: 99, plan: [{lol:1}], empty names) that then broke the client. */

import { MUSCLE_GROUPS } from './muscles.js';

export class BadRequest extends Error {
  constructor(message) {
    super(message);
    this.status = 400;
  }
}

const bad = msg => { throw new BadRequest(msg); };

export const ISO_DATE = /^\d{4}-\d{2}-\d{2}$/;
export const ISO_MONTH = /^\d{4}-\d{2}$/;

export function isValidISODate(s) {
  if (!ISO_DATE.test(String(s || ''))) return false;
  const d = new Date(s + 'T12:00:00');
  return !Number.isNaN(d.getTime()) && d.toLocaleDateString('sv-SE') === s;
}

export function requireISODate(s, field = 'date') {
  if (!isValidISODate(s)) bad(`${field} muss ein Datum im Format JJJJ-MM-TT sein`);
  return s;
}

/* numbers arriving as strings from JSON are common here, so coerce then bound */
export function num(value, { min, max, field, fallback = null }) {
  if (value === undefined || value === null || value === '') {
    if (fallback !== null) return fallback;
    bad(`${field} fehlt`);
  }
  const n = Number(value);
  if (!Number.isFinite(n)) bad(`${field} muss eine Zahl sein`);
  if (n < min || n > max) bad(`${field} muss zwischen ${min} und ${max} liegen`);
  return n;
}

export function name(value, field = 'Name') {
  const s = String(value ?? '').trim();
  if (!s) bad(`${field} darf nicht leer sein`);
  if (s.length > 40) bad(`${field} darf höchstens 40 Zeichen haben`);
  return s;
}

export function hexColor(value, fallback = '#C8FF00') {
  if (value === undefined || value === null || value === '') return fallback;
  const s = String(value).trim();
  if (!/^#[0-9a-f]{6}$/i.test(s)) bad('color muss ein Hex-Wert wie #C8FF00 sein');
  return s.toUpperCase();
}

const MACRO_BOUNDS = {
  kcal: [500, 8000],
  prot: [0, 500],
  carb: [0, 1200],
  fat: [0, 400],
};

export function macros(value) {
  if (value === undefined || value === null) return null;
  if (typeof value !== 'object' || Array.isArray(value)) bad('macros muss ein Objekt sein');
  const out = {};
  for (const [key, [min, max]] of Object.entries(MACRO_BOUNDS)) {
    out[key] = Math.round(num(value[key], { min, max, field: `macros.${key}` }));
  }
  return out;
}

/* ── plan ──────────────────────────────────────────────────────────────── */

const str = (v, max) => String(v ?? '').slice(0, max);

function exercise(raw, dayIdx, exIdx) {
  const where = `Übung ${exIdx + 1} in Tag ${dayIdx + 1}`;
  if (!raw || typeof raw !== 'object') bad(`${where} ist kein Objekt`);
  const id = str(raw.id, 40).trim();
  if (!id) bad(`${where}: id fehlt`);
  // optional — drives the per-muscle volume analysis; blank falls back to
  // keyword inference from the exercise name
  const muscle = str(raw.muscle, 20).trim();
  if (muscle && !MUSCLE_GROUPS.includes(muscle)) bad(`${where}: unbekannte Muskelgruppe "${muscle}"`);
  return {
    id,
    name: name(raw.name, `${where}: name`),
    // stored as a string because the v18 shape used strings ("3", "4")
    sets: String(Math.round(num(raw.sets, { min: 1, max: 20, field: `${where}: sets`, fallback: 3 }))),
    reps: str(raw.reps, 30).trim() || '8–12',
    tip: str(raw.tip, 1000).trim(),
    muscle,
  };
}

/* Accepts the v18 day shape and normalises it. Unknown keys are dropped so a
   malformed body can never replace a working plan with garbage. */
export function planDays(days) {
  if (!Array.isArray(days)) bad('days muss ein Array sein');
  if (!days.length) bad('days darf nicht leer sein');
  if (days.length > 14) bad('days darf höchstens 14 Tage enthalten');

  const seen = new Set();
  return days.map((raw, i) => {
    if (!raw || typeof raw !== 'object') bad(`Tag ${i + 1} ist kein Objekt`);
    const id = str(raw.id, 40).trim();
    if (!id) bad(`Tag ${i + 1}: id fehlt`);
    if (seen.has(id)) bad(`Tag-id "${id}" kommt doppelt vor`);
    seen.add(id);
    if (!Array.isArray(raw.exercises)) bad(`Tag ${i + 1}: exercises muss ein Array sein`);
    if (raw.exercises.length > 40) bad(`Tag ${i + 1}: höchstens 40 Übungen`);

    const exercises = raw.exercises.map((e, j) => exercise(e, i, j));
    const exIds = new Set();
    for (const e of exercises) {
      if (exIds.has(e.id)) bad(`Tag ${i + 1}: Übungs-id "${e.id}" kommt doppelt vor`);
      exIds.add(e.id);
    }
    const setTotal = exercises.reduce((a, e) => a + (parseInt(e.sets, 10) || 0), 0);

    return {
      id,
      name: name(raw.name, `Tag ${i + 1}: name`),
      abbr: str(raw.abbr, 8).trim() || id.slice(0, 3).toUpperCase(),
      focus: str(raw.focus, 120).trim(),
      color: hexColor(raw.color, '#C8FF00'),
      colorBg: str(raw.colorBg, 60).trim(),
      grad: str(raw.grad, 200).trim(),
      // derived, never trusted from the client
      sets: setTotal,
      mins: Math.max(20, Math.round(setTotal * 2.5)),
      exercises,
    };
  });
}

/* ── week schedule ─────────────────────────────────────────────────────── */

export const EXTRA_DAY_IDS = ['cardio', 'rest'];

/* Exactly one entry per weekday (0=Sun..6=Sat), each pointing at a real plan
   day or one of the fixed extras. Guards the (user_id, dow) primary key. */
export function weekSchedule(week, planIds) {
  if (!Array.isArray(week)) bad('week muss ein Array sein');
  if (week.length !== 7) bad('week muss 7 Einträge haben');

  const allowed = new Set([...planIds, ...EXTRA_DAY_IDS]);
  const byDow = new Map();
  for (const entry of week) {
    if (!entry || typeof entry !== 'object') bad('week-Eintrag ist kein Objekt');
    const dow = num(entry.dow, { min: 0, max: 6, field: 'week.dow' });
    if (!Number.isInteger(dow)) bad('week.dow muss eine ganze Zahl von 0 bis 6 sein');
    if (byDow.has(dow)) bad(`week enthält den Wochentag ${dow} doppelt`);
    const id = str(entry.id, 40).trim();
    if (!allowed.has(id)) bad(`week: unbekannte Tag-id "${id}"`);
    byDow.set(dow, { dow, id });
  }
  for (let d = 0; d < 7; d++) if (!byDow.has(d)) bad(`week: Wochentag ${d} fehlt`);
  return [...byDow.values()];
}
