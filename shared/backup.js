/* Shared strict backup parser/normaliser for both server and localApi.
   Supports training-app-v1 exports and legacy v18 localStorage dumps. */

import {
  HABIT_KEYS, isValidISODate, MEAL_KEYS, planDays, SET_TYPES, weekSchedule,
  WORKOUT_FATIGUE_LEVELS, WORKOUT_PUMP_LEVELS,
} from './validate.js';

function deToISO(s) {
  const m = /^(\d{1,2})\.(\d{1,2})\.(\d{4})$/.exec(String(s || '').trim());
  if (!m) return null;
  const iso = `${m[3]}-${m[2].padStart(2, '0')}-${m[1].padStart(2, '0')}`;
  return isValidISODate(iso) ? iso : null;
}

const finite = (v, min, max, fallback = 0) => {
  const n = Number(v);
  if (!Number.isFinite(n)) return fallback;
  return Math.min(max, Math.max(min, n));
};

const safeTs = v => {
  const n = Number(v);
  return Number.isFinite(n) && n > 0 ? Math.round(n) : Date.now();
};

export function parseBackup(data, currentPlanIds = []) {
  if (!data || typeof data !== 'object') return null;
  const isV18 = data.items && typeof data.items === 'object'
    && Object.keys(data.items).some(k => /^mv1[78]_/.test(k));
  const isV1 = data.version === 'training-app-v1';
  if (!isV18 && !isV1) return null;

  const rawPlan = isV18 ? data.items.mv17_plan : data.plan;
  const rawWeek = isV18 ? data.items.mv17_week : data.week;

  let plan = null;
  let planIds = [...currentPlanIds];
  if (Array.isArray(rawPlan) && rawPlan.length) {
    try {
      plan = planDays(rawPlan);
      planIds = plan.map(d => d.id);
    } catch { /* keep current plan */ }
  }

  let week = null;
  if (Array.isArray(rawWeek) && rawWeek.length === 7 && planIds.length) {
    try { week = weekSchedule(rawWeek, planIds); } catch { /* keep current week */ }
  }

  const setLogs = [];
  const notes = [];
  const weights = [];
  const measurements = [];
  const nutritionLogs = [];
  const habits = [];
  const sessions = [];
  const dailyCheckins = [];
  const workoutFeedback = [];
  const savedMeals = [];

  if (isV18) {
    const items = data.items;
    const days = items.mv17_days && typeof items.mv17_days === 'object' ? items.mv17_days : {};
    for (const [dayId, exMap] of Object.entries(days)) {
      if (!exMap || typeof exMap !== 'object') continue;
      for (const [exId, exData] of Object.entries(exMap)) {
        if (!exData || typeof exData !== 'object') continue;
        if (exData.note) notes.push({ day_id: String(dayId), exercise_id: String(exId), note: String(exData.note).slice(0, 2000) });
        for (const sess of Array.isArray(exData.history) ? exData.history : []) {
          const date = deToISO(sess?.date);
          if (!date) continue;
          const baseTs = safeTs(sess.ts);
          (Array.isArray(sess.sets) ? sess.sets : []).forEach((s, i) => {
            const kg = finite(s?.kg, 0, 1000, 0);
            const reps = Math.round(finite(s?.reps, 0, 1000, 0));
            if (!kg && !reps) return;
            setLogs.push({ day_id: String(dayId), exercise_id: String(exId), date, kg, reps, set_type: 'working', rir: null, ts: baseTs + i });
          });
        }
      }
    }
    for (const w of Array.isArray(items.mv17_weights) ? items.mv17_weights : []) {
      const date = deToISO(w?.date);
      const kg = Number(w?.kg);
      if (date && Number.isFinite(kg) && kg >= 30 && kg <= 300) {
        weights.push({ date, kg: Math.round(kg * 10) / 10 });
      }
    }
    const rawHabits = items.mv18_habits && typeof items.mv18_habits === 'object' ? items.mv18_habits : {};
    for (const [d, h] of Object.entries(rawHabits)) {
      const date = deToISO(d);
      if (!date || !h || typeof h !== 'object') continue;
      for (const [key, val] of Object.entries(h)) {
        if (HABIT_KEYS.includes(key)) habits.push({ date, key, value: val ? 1 : 0 });
      }
    }
    for (const s of Array.isArray(items.mv18_workout_sessions) ? items.mv18_workout_sessions : []) {
      const date = deToISO(s?.date);
      if (!date) continue;
      sessions.push({
        date, day_id: String(s.day || ''),
        sets: Math.round(finite(s.sets, 0, 500, 0)),
        planned: Math.round(finite(s.planned, 0, 500, 0)),
        completed: Math.round(finite(s.completed, 0, 500, 0)),
        volume: Math.round(finite(s.vol, 0, 1e7, 0)),
        minutes: Math.round(finite(s.minutes, 0, 1440, 0)),
        ts: safeTs(s.ts),
      });
    }
  } else {
    for (const l of Array.isArray(data.logs) ? data.logs : []) {
      if (!l || !isValidISODate(l.date)) continue;
      const kg = finite(l.kg, 0, 1000, 0);
      const reps = Math.round(finite(l.reps, 0, 1000, 0));
      if (!kg && !reps) continue;
      const st = SET_TYPES.includes(l.set_type ?? l.setType) ? (l.set_type ?? l.setType) : 'working';
      const rirRaw = l.rir;
      const rir = rirRaw !== null && rirRaw !== undefined && Number.isInteger(Number(rirRaw)) && Number(rirRaw) >= 0 && Number(rirRaw) <= 4
        ? Number(rirRaw) : null;
      setLogs.push({
        day_id: String(l.day_id ?? ''), exercise_id: String(l.exercise_id ?? ''),
        date: l.date, kg, reps, set_type: st, rir, ts: safeTs(l.ts),
      });
    }
    for (const n of Array.isArray(data.notes) ? data.notes : []) {
      if (!n) continue;
      notes.push({
        day_id: String(n.day_id ?? ''), exercise_id: String(n.exercise_id ?? ''),
        note: String(n.note ?? '').slice(0, 2000),
      });
    }
    for (const w of Array.isArray(data.weights) ? data.weights : []) {
      const kg = Number(w?.kg);
      if (w && isValidISODate(w.date) && Number.isFinite(kg) && kg >= 30 && kg <= 300) {
        weights.push({ date: w.date, kg: Math.round(kg * 10) / 10 });
      }
    }
    const rawHabits = data.habits && typeof data.habits === 'object' && !Array.isArray(data.habits) ? data.habits : {};
    for (const [date, h] of Object.entries(rawHabits)) {
      if (!isValidISODate(date) || !h || typeof h !== 'object') continue;
      for (const [key, val] of Object.entries(h)) {
        if (HABIT_KEYS.includes(key)) habits.push({ date, key, value: val ? 1 : 0 });
      }
    }
    for (const s of Array.isArray(data.sessions) ? data.sessions : []) {
      if (!s || !isValidISODate(s.date)) continue;
      sessions.push({
        date: s.date, day_id: String(s.day_id ?? ''),
        sets: Math.round(finite(s.sets, 0, 500, 0)),
        planned: Math.round(finite(s.planned, 0, 500, 0)),
        completed: Math.round(finite(s.completed, 0, 500, 0)),
        volume: Math.round(finite(s.volume, 0, 1e7, 0)),
        minutes: Math.round(finite(s.minutes, 0, 1440, 0)),
        ts: safeTs(s.ts),
      });
    }
    for (const m of Array.isArray(data.measurements) ? data.measurements : []) {
      const cm = Number(m?.waist_cm ?? m?.waistCm);
      if (m && isValidISODate(m.date) && Number.isFinite(cm) && cm >= 40 && cm <= 200) {
        measurements.push({ date: m.date, waist_cm: Math.round(cm * 10) / 10 });
      }
    }
    for (const n of Array.isArray(data.nutritionLogs) ? data.nutritionLogs : []) {
      if (!n || !isValidISODate(n.date)) continue;
      nutritionLogs.push({
        date: n.date,
        meal_key: String(n.meal_key ?? 'quick').slice(0, 32),
        label: String(n.label ?? '').slice(0, 80),
        kcal: Math.round(finite(n.kcal, 0, 5000, 0)),
        prot: Math.round(finite(n.prot, 0, 300, 0)),
        carb: Math.round(finite(n.carb, 0, 600, 0)),
        fat: Math.round(finite(n.fat, 0, 250, 0)),
        ts: safeTs(n.ts),
      });
    }
    for (const dc of Array.isArray(data.dailyCheckins) ? data.dailyCheckins : []) {
      if (!dc || !isValidISODate(dc.date)) continue;
      const waterRaw = dc.water_ml ?? dc.waterMl;
      const sleepRaw = dc.sleep_h ?? dc.sleepH;
      const energyRaw = dc.energy;
      const sorenessRaw = dc.soreness;
      const sleepNum = sleepRaw !== null && sleepRaw !== undefined && sleepRaw !== '' ? Number(sleepRaw) : null;
      const energyNum = energyRaw !== null && energyRaw !== undefined && energyRaw !== '' ? Number(energyRaw) : null;
      const sorenessNum = sorenessRaw !== null && sorenessRaw !== undefined && sorenessRaw !== '' ? Number(sorenessRaw) : null;
      dailyCheckins.push({
        date: dc.date,
        water_ml: Math.round(finite(waterRaw, 0, 10000, 0)),
        sleep_h: sleepNum !== null && Number.isFinite(sleepNum) && sleepNum >= 2 && sleepNum <= 16
          ? Math.round(sleepNum * 10) / 10 : null,
        energy: energyNum !== null && Number.isInteger(energyNum) && energyNum >= 1 && energyNum <= 5 ? energyNum : null,
        soreness: sorenessNum !== null && Number.isInteger(sorenessNum) && sorenessNum >= 1 && sorenessNum <= 5 ? sorenessNum : null,
        updated_at: safeTs(dc.updated_at ?? dc.updatedAt),
      });
    }
    for (const wf of Array.isArray(data.workoutFeedback) ? data.workoutFeedback : []) {
      if (!wf || !isValidISODate(wf.date)) continue;
      const dayId = String(wf.day_id ?? wf.dayId ?? '').trim().slice(0, 40);
      if (!dayId) continue;
      const pump = wf.pump && WORKOUT_PUMP_LEVELS.includes(String(wf.pump)) ? String(wf.pump) : null;
      const fatigue = wf.fatigue && WORKOUT_FATIGUE_LEVELS.includes(String(wf.fatigue)) ? String(wf.fatigue) : null;
      workoutFeedback.push({
        date: wf.date,
        day_id: dayId,
        pump,
        fatigue,
        updated_at: safeTs(wf.updated_at ?? wf.updatedAt),
      });
    }
    for (const sm of Array.isArray(data.savedMeals) ? data.savedMeals : []) {
      if (!sm || typeof sm !== 'object') continue;
      const mealName = String(sm.name ?? '').trim().slice(0, 60);
      if (!mealName) continue;
      const rawId = sm.id !== undefined && sm.id !== null ? String(sm.id).trim() : '';
      const id = rawId && rawId.length <= 60 && /^[A-Za-z0-9_.:-]+$/.test(rawId) ? rawId : null;
      const rawKey = String(sm.meal_key ?? sm.mealKey ?? 'snack').trim();
      const mealKey = MEAL_KEYS.includes(rawKey) ? rawKey : 'snack';
      const gramsRaw = sm.grams;
      const gramsNum = gramsRaw !== null && gramsRaw !== undefined && gramsRaw !== '' ? Number(gramsRaw) : null;
      savedMeals.push({
        id,
        name: mealName,
        meal_key: mealKey,
        kcal: Math.round(finite(sm.kcal, 0, 5000, 0)),
        prot: Math.round(finite(sm.prot, 0, 300, 0)),
        carb: Math.round(finite(sm.carb, 0, 600, 0)),
        fat: Math.round(finite(sm.fat, 0, 250, 0)),
        grams: gramsNum !== null && Number.isFinite(gramsNum) && gramsNum >= 1 && gramsNum <= 5000
          ? Math.round(gramsNum) : null,
        created_at: safeTs(sm.created_at ?? sm.createdAt),
      });
    }
  }

  return {
    plan, week, setLogs, notes, weights, measurements, nutritionLogs, habits, sessions,
    dailyCheckins, workoutFeedback, savedMeals, user: data.user ?? null,
  };
}
