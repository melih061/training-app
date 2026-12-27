import { Router } from 'express';
import { db, getUser, getPlan, setPlan, getWeek, setWeek, getHabitsMap, tx, upsertSavedMeal } from '../db.js';
import { publicUser } from './users.js';
import { parseBackup } from '../../shared/backup.js';

const r = Router();

function safeSlug(name) {
  return String(name || '')
    .normalize('NFKD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9_-]+/g, '-')
    .replace(/^-+|-+$/g, '') || 'profil';
}

const csvCell = v => {
  const s = String(v ?? '');
  return /[",\r\n;]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
};

r.get('/:id/export.csv', (req, res) => {
  const user = getUser(req.params.id);
  if (!user) return res.status(404).json({ error: 'Profil nicht gefunden' });
  const plan = getPlan(user.id);
  const dayNames = new Map(plan.map(d => [d.id, d.name]));
  const exNames = new Map();
  for (const d of plan) for (const ex of d.exercises) exNames.set(`${d.id}\0${ex.id}`, ex.name);

  const rows = db.prepare(
    'SELECT date, day_id, exercise_id, set_type, kg, reps, rir FROM set_logs WHERE user_id = ? ORDER BY date ASC, ts ASC, id ASC'
  ).all(user.id);

  const lines = ['Datum,Tag,Übung,Typ,Gewicht_kg,Wdh,RIR,Volumen'];
  for (const row of rows) {
    const vol = Math.round((Number(row.kg) || 0) * (Number(row.reps) || 0) * 10) / 10;
    lines.push([
      row.date,
      dayNames.get(row.day_id) ?? row.day_id,
      exNames.get(`${row.day_id}\0${row.exercise_id}`) ?? row.exercise_id,
      row.set_type || 'working',
      row.kg,
      row.reps,
      row.rir ?? '',
      vol,
    ].map(csvCell).join(','));
  }

  const filename = `training-logs-${safeSlug(user.name)}.csv`;
  res.setHeader('Content-Type', 'text/csv; charset=utf-8');
  res.setHeader(
    'Content-Disposition',
    `attachment; filename="${filename}"; filename*=UTF-8''${encodeURIComponent(filename)}`
  );
  res.send('\uFEFF' + lines.join('\n') + '\n');
});

r.get('/:id/export', (req, res) => {
  const user = getUser(req.params.id);
  if (!user) return res.status(404).json({ error: 'Profil nicht gefunden' });
  const filename = `training-backup-${safeSlug(user.name)}.json`;
  res.setHeader(
    'Content-Disposition',
    `attachment; filename="${filename}"; filename*=UTF-8''${encodeURIComponent(filename)}`
  );
  res.json({
    version: 'training-app-v1',
    exportedAt: new Date().toISOString(),
    user: publicUser(user),
    plan: getPlan(user.id),
    week: getWeek(user.id),
    logs: db.prepare('SELECT day_id, exercise_id, date, kg, reps, set_type, rir, ts FROM set_logs WHERE user_id = ?').all(user.id),
    notes: db.prepare('SELECT day_id, exercise_id, note FROM exercise_notes WHERE user_id = ?').all(user.id),
    weights: db.prepare('SELECT date, kg FROM weights WHERE user_id = ?').all(user.id),
    measurements: db.prepare('SELECT date, waist_cm FROM measurements WHERE user_id = ?').all(user.id),
    nutritionLogs: db.prepare('SELECT date, meal_key, label, kcal, prot, carb, fat, ts FROM nutrition_logs WHERE user_id = ?').all(user.id),
    habits: getHabitsMap(user.id, '0000-00-00'),
    sessions: db.prepare('SELECT date, day_id, sets, planned, completed, volume, minutes, ts FROM workout_sessions WHERE user_id = ?').all(user.id),
    dailyCheckins: db.prepare('SELECT date, water_ml, sleep_h, energy, soreness, updated_at FROM daily_checkins WHERE user_id = ?').all(user.id),
    workoutFeedback: db.prepare('SELECT date, day_id, pump, fatigue, updated_at FROM workout_feedback WHERE user_id = ?').all(user.id),
    savedMeals: db.prepare('SELECT id, name, meal_key, kcal, prot, carb, fat, grams, created_at FROM saved_meals WHERE user_id = ?').all(user.id),
  });
});

function wipeUserData(userId) {
  for (const t of ['set_logs', 'exercise_notes', 'weights', 'measurements', 'nutrition_logs', 'habits', 'workout_sessions', 'daily_checkins', 'workout_feedback', 'saved_meals']) {
    db.prepare(`DELETE FROM ${t} WHERE user_id = ?`).run(userId);
  }
}

const insertLog = db.prepare(
  'INSERT INTO set_logs (user_id, day_id, exercise_id, date, kg, reps, set_type, rir, ts) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)'
);
const insertNote = db.prepare(`INSERT INTO exercise_notes (user_id, day_id, exercise_id, note) VALUES (?, ?, ?, ?)
  ON CONFLICT(user_id, day_id, exercise_id) DO UPDATE SET note = excluded.note`);
const insertWeight = db.prepare(`INSERT INTO weights (user_id, date, kg) VALUES (?, ?, ?)
  ON CONFLICT(user_id, date) DO UPDATE SET kg = excluded.kg`);
const insertMeasurement = db.prepare(`INSERT INTO measurements (user_id, date, waist_cm) VALUES (?, ?, ?)
  ON CONFLICT(user_id, date) DO UPDATE SET waist_cm = excluded.waist_cm`);
const insertNutrition = db.prepare(
  'INSERT INTO nutrition_logs (user_id, date, meal_key, label, kcal, prot, carb, fat, ts) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)'
);
const insertHabit = db.prepare(`INSERT INTO habits (user_id, date, key, value) VALUES (?, ?, ?, ?)
  ON CONFLICT(user_id, date, key) DO UPDATE SET value = excluded.value`);
const insertSession = db.prepare(
  'INSERT INTO workout_sessions (user_id, date, day_id, sets, planned, completed, volume, minutes, ts) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)'
);
const insertDailyCheckin = db.prepare(`INSERT INTO daily_checkins (user_id, date, water_ml, sleep_h, energy, soreness, updated_at)
  VALUES (?, ?, ?, ?, ?, ?, ?)
  ON CONFLICT(user_id, date) DO UPDATE SET
    water_ml = excluded.water_ml,
    sleep_h = excluded.sleep_h,
    energy = excluded.energy,
    soreness = excluded.soreness,
    updated_at = excluded.updated_at`);
const insertWorkoutFeedback = db.prepare(`INSERT INTO workout_feedback (user_id, date, day_id, pump, fatigue, updated_at)
  VALUES (?, ?, ?, ?, ?, ?)
  ON CONFLICT(user_id, date, day_id) DO UPDATE SET
    pump = excluded.pump,
    fatigue = excluded.fatigue,
    updated_at = excluded.updated_at`);

r.post('/:id/import', (req, res) => {
  const user = getUser(req.params.id);
  if (!user) return res.status(404).json({ error: 'Profil nicht gefunden' });
  const currentPlanIds = getPlan(user.id).map(d => d.id);
  const parsed = parseBackup(req.body, currentPlanIds);
  if (!parsed) return res.status(400).json({ error: 'unbekanntes Backup-Format' });

  try {
    tx(() => {
      wipeUserData(user.id);
      if (parsed.plan) setPlan(user.id, parsed.plan);
      if (parsed.week) setWeek(user.id, parsed.week);
      for (const l of parsed.setLogs) {
        insertLog.run(user.id, l.day_id, l.exercise_id, l.date, l.kg, l.reps, l.set_type, l.rir, l.ts);
      }
      for (const n of parsed.notes) insertNote.run(user.id, n.day_id, n.exercise_id, n.note);
      for (const w of parsed.weights) insertWeight.run(user.id, w.date, w.kg);
      for (const m of parsed.measurements) insertMeasurement.run(user.id, m.date, m.waist_cm);
      for (const n of parsed.nutritionLogs) {
        insertNutrition.run(user.id, n.date, n.meal_key, n.label, n.kcal, n.prot, n.carb, n.fat, n.ts);
      }
      for (const h of parsed.habits) insertHabit.run(user.id, h.date, h.key, h.value);
      for (const s of parsed.sessions) {
        insertSession.run(user.id, s.date, s.day_id, s.sets, s.planned, s.completed, s.volume, s.minutes, s.ts);
      }
      for (const dc of parsed.dailyCheckins) {
        insertDailyCheckin.run(user.id, dc.date, dc.water_ml, dc.sleep_h, dc.energy, dc.soreness, dc.updated_at);
      }
      for (const wf of parsed.workoutFeedback) {
        insertWorkoutFeedback.run(user.id, wf.date, wf.day_id, wf.pump, wf.fatigue, wf.updated_at);
      }
      for (const sm of parsed.savedMeals) {
        upsertSavedMeal(user.id, {
          id: sm.id || undefined,
          name: sm.name,
          mealKey: sm.meal_key,
          kcal: sm.kcal,
          prot: sm.prot,
          carb: sm.carb,
          fat: sm.fat,
          grams: sm.grams,
          createdAt: sm.created_at,
        });
      }
    });
    res.json({ ok: true });
  } catch (e) {
    console.error('Import fehlgeschlagen:', e);
    res.status(400).json({ error: 'Import fehlgeschlagen: ' + e.message });
  }
});

export default r;
