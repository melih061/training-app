/* Lightweight localStorage helpers for daily hydration, check-in, workout feedback,
   and reusable nutrition favorites/recents. Broadcasts `ta-daily-update` so Home,
   Nutrition, Training, and App readiness stay synchronized live. */

const EVENT_NAME = 'ta-daily-update';

function emit() {
  try {
    if (typeof window !== 'undefined') {
      window.dispatchEvent(new CustomEvent(EVENT_NAME));
    }
  } catch { /* ignore */ }
}

function readJson(key, fallback) {
  try {
    const raw = localStorage.getItem(key);
    return raw ? JSON.parse(raw) : fallback;
  } catch {
    return fallback;
  }
}

function writeJson(key, value) {
  try {
    localStorage.setItem(key, JSON.stringify(value));
    emit();
  } catch { /* quota */ }
}

export function subscribeDailyTrackers(cb) {
  if (typeof window === 'undefined') return () => {};
  const handler = () => cb();
  window.addEventListener(EVENT_NAME, handler);
  return () => window.removeEventListener(EVENT_NAME, handler);
}

/* ── Water counter (ml) ── */
const waterKey = (userId, date) => `ta_water_${userId}_${date}`;

export function readWaterMl(userId, date) {
  if (!userId || !date) return 0;
  const val = Number(readJson(waterKey(userId, date), 0));
  return Number.isFinite(val) ? Math.max(0, Math.min(10000, Math.round(val))) : 0;
}

export function saveWaterMl(userId, date, ml) {
  if (!userId || !date) return 0;
  const clamped = Math.max(0, Math.min(10000, Math.round(Number(ml) || 0)));
  writeJson(waterKey(userId, date), clamped);
  return clamped;
}

/* ── Daily subjective check-in (sleepH, energy 1-5, soreness 1-5) ── */
const checkinKey = (userId, date) => `ta_checkin_${userId}_${date}`;
const EMPTY_CHECKIN = { sleepH: null, energy: null, soreness: null };

export function readDailyCheckin(userId, date) {
  if (!userId || !date) return { ...EMPTY_CHECKIN };
  const raw = readJson(checkinKey(userId, date), EMPTY_CHECKIN);
  return {
    sleepH: raw?.sleepH !== null && raw?.sleepH !== undefined ? Number(raw.sleepH) : null,
    energy: raw?.energy !== null && raw?.energy !== undefined ? Number(raw.energy) : null,
    soreness: raw?.soreness !== null && raw?.soreness !== undefined ? Number(raw.soreness) : null,
  };
}

export function saveDailyCheckin(userId, date, patch) {
  if (!userId || !date) return { ...EMPTY_CHECKIN };
  const next = { ...readDailyCheckin(userId, date), ...(patch || {}) };
  writeJson(checkinKey(userId, date), next);
  return next;
}

/* ── Post-workout RP feedback (pump & fatigue) ── */
const feedbackKey = (userId, date, dayId) => `ta_wfb_${userId}_${date}_${dayId}`;

export function readWorkoutFeedback(userId, date, dayId) {
  if (!userId || !date || !dayId) return { pump: null, fatigue: null };
  const raw = readJson(feedbackKey(userId, date, dayId), null);
  return { pump: raw?.pump || null, fatigue: raw?.fatigue || null };
}

export function saveWorkoutFeedback(userId, date, dayId, patch) {
  if (!userId || !date || !dayId) return { pump: null, fatigue: null };
  const next = { ...readWorkoutFeedback(userId, date, dayId), ...(patch || {}) };
  writeJson(feedbackKey(userId, date, dayId), next);
  return next;
}

/* ── Recent & Saved Meals (Favorites / Templates) ── */
const recentMealsKey = userId => `ta_recent_meals_${userId}`;
const savedMealsKey = userId => `ta_saved_meals_${userId}`;

export function readRecentMeals(userId) {
  if (!userId) return [];
  const arr = readJson(recentMealsKey(userId), []);
  return Array.isArray(arr) ? arr.slice(0, 8) : [];
}

export function pushRecentMeal(userId, entry) {
  if (!userId || !entry?.label) return [];
  const cleanLabel = String(entry.label).trim().slice(0, 80);
  if (!cleanLabel) return readRecentMeals(userId);
  const item = {
    label: cleanLabel,
    mealKey: entry.mealKey || 'snack',
    kcal: Math.round(Number(entry.kcal) || 0),
    prot: Math.round(Number(entry.prot) || 0),
    carb: Math.round(Number(entry.carb) || 0),
    fat: Math.round(Number(entry.fat) || 0),
    grams: entry.grams ? Math.round(Number(entry.grams)) : null,
  };
  const prev = readRecentMeals(userId).filter(x => x.label.toLowerCase() !== cleanLabel.toLowerCase());
  const next = [item, ...prev].slice(0, 8);
  writeJson(recentMealsKey(userId), next);
  return next;
}

export function readSavedMeals(userId) {
  if (!userId) return [];
  const arr = readJson(savedMealsKey(userId), []);
  return Array.isArray(arr) ? arr.slice(0, 20) : [];
}

export function saveMealTemplate(userId, tpl) {
  if (!userId || !tpl?.name) return [];
  const item = {
    id: tpl.id || `tpl_${Date.now().toString(36)}`,
    name: String(tpl.name).trim().slice(0, 60),
    mealKey: tpl.mealKey || 'snack',
    kcal: Math.round(Number(tpl.kcal) || 0),
    prot: Math.round(Number(tpl.prot) || 0),
    carb: Math.round(Number(tpl.carb) || 0),
    fat: Math.round(Number(tpl.fat) || 0),
    grams: tpl.grams ? Math.round(Number(tpl.grams)) : null,
  };
  const prev = readSavedMeals(userId).filter(x => x.name.toLowerCase() !== item.name.toLowerCase());
  const next = [item, ...prev].slice(0, 20);
  writeJson(savedMealsKey(userId), next);
  return next;
}

export function deleteSavedMeal(userId, id) {
  if (!userId || !id) return [];
  const next = readSavedMeals(userId).filter(x => x.id !== id);
  writeJson(savedMealsKey(userId), next);
  return next;
}

function setIfChanged(key, value) {
  try {
    const serialized = JSON.stringify(value);
    if (localStorage.getItem(key) === serialized) return false;
    localStorage.setItem(key, serialized);
    return true;
  } catch {
    return false;
  }
}

/* Hydrate localStorage tracker cache directly from DB-backed AppState
   without firing per-field events or feedback loops. Emits once if changed. */
export function hydrateDailyTrackersFromState(userId, state) {
  if (!userId || !state) return false;
  let changed = false;

  if (state.dailyToday && state.dailyToday.date) {
    const date = state.dailyToday.date;
    const clampedWater = Math.max(0, Math.min(10000, Math.round(Number(state.dailyToday.waterMl) || 0)));
    if (setIfChanged(waterKey(userId, date), clampedWater)) changed = true;

    const checkin = {
      sleepH: state.dailyToday.sleepH !== null && state.dailyToday.sleepH !== undefined ? Number(state.dailyToday.sleepH) : null,
      energy: state.dailyToday.energy !== null && state.dailyToday.energy !== undefined ? Number(state.dailyToday.energy) : null,
      soreness: state.dailyToday.soreness !== null && state.dailyToday.soreness !== undefined ? Number(state.dailyToday.soreness) : null,
    };
    if (setIfChanged(checkinKey(userId, date), checkin)) changed = true;
  }

  if (Array.isArray(state.workoutFeedback)) {
    for (const fb of state.workoutFeedback) {
      if (!fb?.date || !fb?.dayId) continue;
      const val = { pump: fb.pump || null, fatigue: fb.fatigue || null };
      if (setIfChanged(feedbackKey(userId, fb.date, fb.dayId), val)) changed = true;
    }
  }

  if (Array.isArray(state.savedMeals)) {
    if (setIfChanged(savedMealsKey(userId), state.savedMeals.slice(0, 20))) changed = true;
  }

  if (changed) emit();
  return changed;
}
