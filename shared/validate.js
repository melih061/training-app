/* Input validation shared by server routes and localApi.
   Every helper returns clean data or throws BadRequest (HTTP 400 with German copy). */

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
export const HABIT_KEYS = ['protein', 'steps', 'water', 'sleep', 'recovery'];
export const SET_TYPES = ['working', 'warmup', 'drop', 'failure'];
export const EXERCISE_MODES = ['external', 'bodyweight_plus', 'time_sec', 'unilateral'];
export const DIET_MODES = ['alle', 'vegetarisch', 'vegan', 'laktosefrei', 'ohne_schwein'];
export const THEME_MODES = ['dark', 'light', 'auto'];
export const ACCENT_THEMES = ['orange', 'neon'];
export const WORKOUT_PUMP_LEVELS = ['wenig', 'optimal', 'stark'];
export const WORKOUT_FATIGUE_LEVELS = ['frisch', 'mittel', 'hoch'];
export const MEAL_KEYS = ['breakfast', 'lunch', 'dinner', 'snack', 'quick'];
export const SUPERSET_GROUPS = ['', 'A', 'B', 'C', 'D'];

export function isValidISODate(s) {
  if (!ISO_DATE.test(String(s || ''))) return false;
  const [y, m, d] = String(s).split('-').map(Number);
  const dt = new Date(Date.UTC(y, m - 1, d));
  return !Number.isNaN(dt.getTime())
    && dt.getUTCFullYear() === y
    && dt.getUTCMonth() === m - 1
    && dt.getUTCDate() === d;
}

export function requireISODate(s, field = 'Datum') {
  if (!isValidISODate(s)) bad(`${field} muss ein gültiges Datum im Format JJJJ-MM-TT sein`);
  return s;
}

/* Allow +1 calendar day skew between UTC servers and UTC+1..+14 browsers. */
export function maxAllowedDateISO(todayISO, skewDays = 1) {
  const [y, m, d] = todayISO.split('-').map(Number);
  const dt = new Date(Date.UTC(y, m - 1, d + skewDays));
  const yy = dt.getUTCFullYear();
  const mm = String(dt.getUTCMonth() + 1).padStart(2, '0');
  const dd = String(dt.getUTCDate()).padStart(2, '0');
  return `${yy}-${mm}-${dd}`;
}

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

export function hexColor(value, fallback = '#34D399') {
  if (value === undefined || value === null || value === '') return fallback;
  const s = String(value).trim();
  if (!/^#[0-9a-f]{6}$/i.test(s)) bad('Farbe muss ein Hex-Wert wie #34D399 sein');
  return s.toUpperCase();
}

const MACRO_BOUNDS = {
  kcal: [500, 8000, 'Kalorien'],
  prot: [0, 500, 'Protein'],
  carb: [0, 1200, 'Kohlenhydrate'],
  fat: [0, 400, 'Fett'],
};

export function macros(value) {
  if (value === undefined || value === null) return null;
  if (typeof value !== 'object' || Array.isArray(value)) bad('Makros müssen ein Objekt sein');
  const out = {};
  for (const [key, [min, max, label]] of Object.entries(MACRO_BOUNDS)) {
    out[key] = Math.round(num(value[key], { min, max, field: label }));
  }
  return out;
}

export function sanitizePrefs(raw, base = {}) {
  if (raw === undefined || raw === null) return base;
  if (typeof raw !== 'object' || Array.isArray(raw)) bad('Einstellungen müssen ein Objekt sein');
  const out = { ...base };
  if (raw.diet !== undefined) {
    const d = String(raw.diet).trim();
    out.diet = DIET_MODES.includes(d) ? d : 'alle';
  }
  if (raw.theme !== undefined) {
    const t = String(raw.theme).trim();
    out.theme = THEME_MODES.includes(t) ? t : 'dark';
  }
  if (raw.hideWeight !== undefined) out.hideWeight = Boolean(raw.hideWeight);
  if (raw.habits && typeof raw.habits === 'object' && !Array.isArray(raw.habits)) {
    const h = { ...(out.habits || {}) };
    if (raw.habits.waterL !== undefined) h.waterL = Math.round(num(raw.habits.waterL, { min: 0.5, max: 8, field: 'Wasserziel' }) * 10) / 10;
    if (raw.habits.steps !== undefined) h.steps = Math.round(num(raw.habits.steps, { min: 0, max: 50000, field: 'Schritteziel' }));
    if (raw.habits.sleepH !== undefined) h.sleepH = Math.round(num(raw.habits.sleepH, { min: 4, max: 14, field: 'Schlafziel' }) * 10) / 10;
    if (raw.habits.stepsLabel !== undefined) h.stepsLabel = String(raw.habits.stepsLabel).trim().slice(0, 30) || 'Bewegung';
    out.habits = h;
  }
  if (Array.isArray(raw.deloadWeeks)) {
    out.deloadWeeks = [...new Set(raw.deloadWeeks.filter(isValidISODate))].slice(-26);
  }
  if (raw.uiConfig && typeof raw.uiConfig === 'object' && !Array.isArray(raw.uiConfig)) {
    const u = { ...(out.uiConfig || {}) };
    if (raw.uiConfig.compactWorkout !== undefined) u.compactWorkout = Boolean(raw.uiConfig.compactWorkout);
    if (raw.uiConfig.hideRir !== undefined) u.hideRir = Boolean(raw.uiConfig.hideRir);
    if (raw.uiConfig.showWeekBelowFold !== undefined) u.showWeekBelowFold = Boolean(raw.uiConfig.showWeekBelowFold);
    if (raw.uiConfig.defaultRestSec !== undefined) {
      u.defaultRestSec = Math.round(num(raw.uiConfig.defaultRestSec, { min: 30, max: 300, field: 'Standard-Pause' }));
    }
    if (raw.uiConfig.showFuelSegmentBar !== undefined) u.showFuelSegmentBar = Boolean(raw.uiConfig.showFuelSegmentBar);
    if (raw.uiConfig.trainingDayBonusKcal !== undefined) {
      u.trainingDayBonusKcal = Math.round(num(raw.uiConfig.trainingDayBonusKcal, { min: 0, max: 800, field: 'Trainingstag-Bonus' }));
    }
    if (raw.uiConfig.weeklyRunKmGoal !== undefined) {
      u.weeklyRunKmGoal = Math.round(num(raw.uiConfig.weeklyRunKmGoal, { min: 0, max: 300, field: 'Lauf-Wochenziel' }) * 10) / 10;
    }
    if (raw.uiConfig.accentTheme !== undefined) {
      u.accentTheme = ACCENT_THEMES.includes(String(raw.uiConfig.accentTheme))
        ? String(raw.uiConfig.accentTheme)
        : 'orange';
    }
    out.uiConfig = u;
  }
  return out;
}

/* ── plan ──────────────────────────────────────────────────────────────── */

const str = (v, max) => String(v ?? '').slice(0, max);

/* Guard CSS gradient strings against url(...) or injection characters */
function safeGrad(raw) {
  const s = str(raw, 200).trim();
  if (!s) return '';
  if (/url\s*\(|expression\s*\(|[;{}<>]/i.test(s)) return '';
  return s;
}

function cleanId(raw, label) {
  const id = str(raw, 40).trim();
  if (!id) bad(`${label}: ID fehlt`);
  if (id.includes('|')) bad(`${label}: ID darf kein "|" enthalten`);
  return id;
}

function exercise(raw, dayIdx, exIdx) {
  const where = `Übung ${exIdx + 1} in Tag ${dayIdx + 1}`;
  if (!raw || typeof raw !== 'object') bad(`${where} ist kein Objekt`);
  const id = cleanId(raw.id, where);
  let muscle = str(raw.muscle, 20).trim();
  if (muscle === 'Beine') muscle = 'Quadrizeps';
  if (muscle && !MUSCLE_GROUPS.includes(muscle)) bad(`${where}: unbekannte Muskelgruppe "${muscle}"`);

  const modeRaw = str(raw.mode, 20).trim();
  const mode = EXERCISE_MODES.includes(modeRaw) ? modeRaw : 'external';
  const stepKg = raw.stepKg !== undefined && raw.stepKg !== null && raw.stepKg !== ''
    ? Math.round(num(raw.stepKg, { min: 0.25, max: 10, field: `${where}: Gewichtsschritt` }) * 100) / 100
    : undefined;
  const restSec = raw.restSec !== undefined && raw.restSec !== null && raw.restSec !== ''
    ? Math.round(num(raw.restSec, { min: 30, max: 360, field: `${where}: Pause` }))
    : undefined;
  const supersetRaw = str(raw.superset, 4).trim().toUpperCase();
  const superset = SUPERSET_GROUPS.includes(supersetRaw) ? supersetRaw : '';

  const out = {
    id,
    name: name(raw.name, `${where}: Name`),
    sets: String(Math.round(num(raw.sets, { min: 1, max: 20, field: `${where}: Sätze`, fallback: 3 }))),
    reps: str(raw.reps, 30).trim() || '8–12',
    tip: str(raw.tip, 1000).trim(),
    muscle,
  };
  if (mode !== 'external') out.mode = mode;
  if (stepKg !== undefined) out.stepKg = stepKg;
  if (restSec !== undefined) out.restSec = restSec;
  if (superset) out.superset = superset;
  return out;
}

export function planDays(days) {
  if (!Array.isArray(days)) bad('Trainingsplan muss eine Liste sein');
  if (!days.length) bad('Trainingsplan darf nicht leer sein');
  if (days.length > 14) bad('Trainingsplan darf höchstens 14 Tage enthalten');

  const seen = new Set();
  return days.map((raw, i) => {
    if (!raw || typeof raw !== 'object') bad(`Tag ${i + 1} ist kein Objekt`);
    const id = cleanId(raw.id, `Tag ${i + 1}`);
    if (seen.has(id)) bad(`Tag-ID "${id}" kommt doppelt vor`);
    seen.add(id);
    if (!Array.isArray(raw.exercises)) bad(`Tag ${i + 1}: Übungen müssen eine Liste sein`);
    if (raw.exercises.length > 40) bad(`Tag ${i + 1}: höchstens 40 Übungen`);

    const exercises = raw.exercises.map((e, j) => exercise(e, i, j));
    const exIds = new Set();
    for (const e of exercises) {
      if (exIds.has(e.id)) bad(`Tag ${i + 1}: Übungs-ID "${e.id}" kommt doppelt vor`);
      exIds.add(e.id);
    }
    const setTotal = exercises.reduce((a, e) => a + (parseInt(e.sets, 10) || 0), 0);

    return {
      id,
      name: name(raw.name, `Tag ${i + 1}: Name`),
      abbr: str(raw.abbr, 8).trim() || id.slice(0, 3).toUpperCase(),
      focus: str(raw.focus, 120).trim(),
      color: hexColor(raw.color, '#34D399'),
      colorBg: str(raw.colorBg, 60).trim(),
      grad: safeGrad(raw.grad),
      sets: setTotal,
      mins: Math.max(20, Math.round(setTotal * 3 + 6)),
      exercises,
    };
  });
}

/* ── week schedule ─────────────────────────────────────────────────────── */

export const EXTRA_DAY_IDS = ['cardio', 'rest'];

export function weekSchedule(week, planIds) {
  if (!Array.isArray(week)) bad('Wochenplan muss eine Liste sein');
  if (week.length !== 7) bad('Wochenplan muss 7 Tage haben');

  const allowed = new Set([...planIds, ...EXTRA_DAY_IDS]);
  const byDow = new Map();
  for (const entry of week) {
    if (!entry || typeof entry !== 'object') bad('Wochenplan-Eintrag ist ungültig');
    const dow = num(entry.dow, { min: 0, max: 6, field: 'Wochentag' });
    if (!Number.isInteger(dow)) bad('Wochentag muss eine ganze Zahl von 0 bis 6 sein');
    if (byDow.has(dow)) bad(`Wochentag ${dow} kommt doppelt vor`);
    const id = str(entry.id, 40).trim();
    if (!allowed.has(id)) bad(`Wochenplan: unbekannter Trainingstag "${id}"`);
    byDow.set(dow, { dow, id });
  }
  for (let d = 0; d < 7; d++) if (!byDow.has(d)) bad(`Wochenplan: Wochentag ${d} fehlt`);
  // Always return Mon (1) .. Sun (0) order for parity between server and localApi
  return [...byDow.values()].sort((a, b) => ((a.dow + 6) % 7) - ((b.dow + 6) % 7));
}

/* ── foods & GPS activities ────────────────────────────────────────────── */

export const ACTIVITY_TYPES = ['run', 'walk', 'ride', 'hike', 'cardio'];
export const RUN_WORKOUT_TYPES = ['locker', 'tempo', 'intervall', 'lang', 'wettkampf'];

export function validateFoodItem(raw = {}) {
  if (!raw || typeof raw !== 'object') bad('Lebensmittel-Daten fehlen');
  const foodName = String(raw.name ?? '').trim().slice(0, 100);
  if (!foodName) bad('Name darf nicht leer sein');
  const barcodeRaw = String(raw.barcode ?? '').trim().replace(/[^0-9A-Za-z]/g, '').slice(0, 32);
  return {
    name: foodName,
    brand: String(raw.brand ?? '').trim().slice(0, 60),
    category: String(raw.category ?? 'Eigenes').trim().slice(0, 40) || 'Eigenes',
    barcode: barcodeRaw || null,
    kcal: Math.round(num(raw.kcal, { min: 0, max: 1200, field: 'Kalorien pro 100g' }) * 10) / 10,
    prot: Math.round(num(raw.prot, { min: 0, max: 100, field: 'Protein pro 100g', fallback: 0 }) * 10) / 10,
    carb: Math.round(num(raw.carb, { min: 0, max: 100, field: 'Kohlenhydrate pro 100g', fallback: 0 }) * 10) / 10,
    fat: Math.round(num(raw.fat, { min: 0, max: 100, field: 'Fett pro 100g', fallback: 0 }) * 10) / 10,
    defaultG: Math.round(num(raw.defaultG, { min: 1, max: 2000, field: 'Standardportion', fallback: 100 })),
    state: ['roh', 'gekocht', 'fertig'].includes(raw.state) ? raw.state : 'fertig',
  };
}

export function validateGpsActivity(raw = {}, todayISOVal = null) {
  if (!raw || typeof raw !== 'object') bad('Aktivitätsdaten fehlen');
  const date = raw.date ? requireISODate(raw.date) : todayISOVal;
  if (!date) bad('Datum fehlt');
  if (todayISOVal && date > maxAllowedDateISO(todayISOVal)) {
    bad('Datum darf nicht in der Zukunft liegen');
  }
  const type = ACTIVITY_TYPES.includes(raw.type) ? raw.type : 'run';
  const title = String(raw.title ?? '').trim().slice(0, 80) || (type === 'run' ? 'Lauf' : 'Aktivität');
  const points = Array.isArray(raw.points) ? raw.points.slice(0, 20000) : [];
  const durationS = Math.round(num(raw.durationS ?? raw.duration_s, { min: 0, max: 86400 * 2, field: 'Dauer', fallback: 0 }));
  const distanceM = Math.round(num(raw.distanceM ?? raw.distance_m, { min: 0, max: 500000, field: 'Distanz', fallback: 0 }));
  const shoeIdRaw = raw.shoeId ?? raw.shoe_id;
  const shoeId = shoeIdRaw !== undefined && shoeIdRaw !== null && shoeIdRaw !== '' ? Number(shoeIdRaw) : null;
  const rpeRaw = raw.rpe;
  const rpe = rpeRaw !== undefined && rpeRaw !== null && rpeRaw !== ''
    ? Math.round(num(rpeRaw, { min: 1, max: 10, field: 'RPE' }))
    : null;
  const notes = String(raw.notes ?? '').trim().slice(0, 300);
  const workoutType = RUN_WORKOUT_TYPES.includes(raw.workoutType ?? raw.workout_type)
    ? (raw.workoutType ?? raw.workout_type)
    : 'locker';
  return {
    date, type, title, points, durationS, distanceM,
    shoeId: Number.isInteger(shoeId) && shoeId > 0 ? shoeId : null,
    rpe, notes, workoutType,
  };
}

export function validateRoute(raw = {}) {
  if (!raw || typeof raw !== 'object') bad('Routendaten fehlen');
  const routeName = String(raw.name ?? '').trim().slice(0, 80);
  if (!routeName) bad('Routenname darf nicht leer sein');
  const points = Array.isArray(raw.points) ? raw.points.slice(0, 5000) : [];
  if (points.length < 2) bad('Route braucht mindestens 2 Punkte');
  return { name: routeName, points };
}

export function validateShoe(raw = {}) {
  if (!raw || typeof raw !== 'object') bad('Schuhdaten fehlen');
  const shoeName = String(raw.name ?? '').trim().slice(0, 80);
  if (!shoeName) bad('Schuhname darf nicht leer sein');
  return {
    name: shoeName,
    brand: String(raw.brand ?? '').trim().slice(0, 50),
    maxKm: Math.round(num(raw.maxKm ?? raw.max_km, { min: 100, max: 3000, field: 'Maximal-Distanz (km)', fallback: 600 })),
    initialKm: Math.round(num(raw.initialKm ?? raw.initial_km, { min: 0, max: 5000, field: 'Bisherige km', fallback: 0 }) * 10) / 10,
    isDefault: Boolean(raw.isDefault ?? raw.is_default),
    retired: Boolean(raw.retired),
  };
}

/* ── daily check-ins, workout feedback & saved meals ───────────────────── */

export function validateDailyCheckin(raw) {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) {
    bad('Check-in-Daten müssen ein Objekt sein');
  }
  const out = {};
  if (raw.waterMl !== undefined) {
    const v = num(raw.waterMl, { min: 0, max: 10000, field: 'Wasser (ml)' });
    if (!Number.isInteger(v)) bad('Wasser (ml) muss eine ganze Zahl sein');
    out.waterMl = v;
  }
  if (raw.sleepH !== undefined) {
    if (raw.sleepH === null || raw.sleepH === '') {
      out.sleepH = null;
    } else {
      out.sleepH = Math.round(num(raw.sleepH, { min: 2, max: 16, field: 'Schlaf (h)' }) * 10) / 10;
    }
  }
  if (raw.energy !== undefined) {
    if (raw.energy === null || raw.energy === '') {
      out.energy = null;
    } else {
      const v = num(raw.energy, { min: 1, max: 5, field: 'Energie' });
      if (!Number.isInteger(v)) bad('Energie muss eine ganze Zahl zwischen 1 und 5 sein');
      out.energy = v;
    }
  }
  if (raw.soreness !== undefined) {
    if (raw.soreness === null || raw.soreness === '') {
      out.soreness = null;
    } else {
      const v = num(raw.soreness, { min: 1, max: 5, field: 'Muskelkater' });
      if (!Number.isInteger(v)) bad('Muskelkater muss eine ganze Zahl zwischen 1 und 5 sein');
      out.soreness = v;
    }
  }
  return out;
}

export function validateWorkoutFeedback(raw) {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) {
    bad('Workout-Feedback muss ein Objekt sein');
  }
  const date = requireISODate(raw.date);
  const dayId = String(raw.dayId ?? '').trim();
  if (!dayId) bad('Tag-ID darf nicht leer sein');
  if (dayId.length > 40) bad('Tag-ID darf höchstens 40 Zeichen haben');
  const out = { date, dayId };
  if (raw.pump !== undefined) {
    if (raw.pump === null || raw.pump === '') {
      out.pump = null;
    } else {
      const p = String(raw.pump).trim();
      if (!WORKOUT_PUMP_LEVELS.includes(p)) {
        bad(`Ungültiger Pump-Wert "${p}"`);
      }
      out.pump = p;
    }
  }
  if (raw.fatigue !== undefined) {
    if (raw.fatigue === null || raw.fatigue === '') {
      out.fatigue = null;
    } else {
      const f = String(raw.fatigue).trim();
      if (!WORKOUT_FATIGUE_LEVELS.includes(f)) {
        bad(`Ungültiger Ermüdungs-Wert "${f}"`);
      }
      out.fatigue = f;
    }
  }
  return out;
}

export function validateSavedMeal(raw) {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) {
    bad('Mahlzeit-Daten müssen ein Objekt sein');
  }
  let id;
  if (raw.id !== undefined && raw.id !== null && String(raw.id).trim() !== '') {
    const cleaned = String(raw.id).trim();
    if (cleaned.length > 60) bad('Mahlzeit-ID darf höchstens 60 Zeichen haben');
    if (!/^[A-Za-z0-9_.:-]+$/.test(cleaned)) bad('Mahlzeit-ID enthält ungültige Zeichen');
    id = cleaned;
  }
  const mealName = String(raw.name ?? '').trim();
  if (!mealName) bad('Name darf nicht leer sein');
  if (mealName.length > 60) bad('Name darf höchstens 60 Zeichen haben');
  const mealKeyRaw = raw.mealKey ?? raw.meal_key;
  let mealKey = 'snack';
  if (mealKeyRaw !== undefined && mealKeyRaw !== null && String(mealKeyRaw).trim() !== '') {
    const candidate = String(mealKeyRaw).trim();
    if (!MEAL_KEYS.includes(candidate)) bad(`Ungültige Mahlzeit-Kategorie "${candidate}"`);
    mealKey = candidate;
  }
  const kcal = num(raw.kcal, { min: 0, max: 5000, field: 'Kalorien' });
  if (!Number.isInteger(kcal)) bad('Kalorien müssen eine ganze Zahl sein');
  const prot = num(raw.prot, { min: 0, max: 300, field: 'Protein', fallback: 0 });
  if (!Number.isInteger(prot)) bad('Protein muss eine ganze Zahl sein');
  const carb = num(raw.carb, { min: 0, max: 600, field: 'Kohlenhydrate', fallback: 0 });
  if (!Number.isInteger(carb)) bad('Kohlenhydrate müssen eine ganze Zahl sein');
  const fat = num(raw.fat, { min: 0, max: 250, field: 'Fett', fallback: 0 });
  if (!Number.isInteger(fat)) bad('Fett muss eine ganze Zahl sein');
  let grams = null;
  if (raw.grams !== undefined && raw.grams !== null && raw.grams !== '') {
    const g = num(raw.grams, { min: 1, max: 5000, field: 'Portion (g)' });
    if (!Number.isInteger(g)) bad('Portion (g) muss eine ganze Zahl sein');
    grams = g;
  }
  const out = { name: mealName, mealKey, kcal, prot, carb, fat, grams };
  if (id !== undefined) out.id = id;
  return out;
}
