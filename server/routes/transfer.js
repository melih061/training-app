import { Router } from 'express';
import { db, getUser, getPlan, setPlan, getWeek, setWeek, getLogsGrouped, getHabitsMap } from '../db.js';
import { publicUser } from './users.js';
import { isValidISODate, planDays, weekSchedule } from '../../shared/validate.js';

const r = Router();

r.get('/:id/export', (req, res) => {
  const user = getUser(req.params.id);
  if (!user) return res.status(404).json({ error: 'user nicht gefunden' });
  res.setHeader('Content-Disposition', `attachment; filename="training-backup-${user.name.toLowerCase()}.json"`);
  res.json({
    version: 'training-app-v1',
    exportedAt: new Date().toISOString(),
    user: publicUser(user),
    plan: getPlan(user.id),
    week: getWeek(user.id),
    logs: db.prepare('SELECT day_id, exercise_id, date, kg, reps, ts FROM set_logs WHERE user_id = ?').all(user.id),
    notes: db.prepare('SELECT day_id, exercise_id, note FROM exercise_notes WHERE user_id = ?').all(user.id),
    weights: db.prepare('SELECT date, kg FROM weights WHERE user_id = ?').all(user.id),
    habits: getHabitsMap(user.id, '2000-01-01'),
    sessions: db.prepare('SELECT date, day_id, sets, planned, completed, volume, minutes, ts FROM workout_sessions WHERE user_id = ?').all(user.id),
  });
});

/* "19.7.2026" (de-DE, v18) → "2026-07-19" */
function deToISO(s) {
  const m = /^(\d{1,2})\.(\d{1,2})\.(\d{4})$/.exec(String(s || '').trim());
  if (!m) return null;
  return `${m[3]}-${m[2].padStart(2, '0')}-${m[1].padStart(2, '0')}`;
}

function wipeUserData(userId) {
  for (const t of ['set_logs', 'exercise_notes', 'weights', 'habits', 'workout_sessions']) {
    db.prepare(`DELETE FROM ${t} WHERE user_id = ?`).run(userId);
  }
}

const insertLog = db.prepare(
  'INSERT INTO set_logs (user_id, day_id, exercise_id, date, kg, reps, ts) VALUES (?, ?, ?, ?, ?, ?, ?)'
);
const insertNote = db.prepare(`INSERT INTO exercise_notes (user_id, day_id, exercise_id, note) VALUES (?, ?, ?, ?)
  ON CONFLICT(user_id, day_id, exercise_id) DO UPDATE SET note = excluded.note`);
const insertWeight = db.prepare(`INSERT INTO weights (user_id, date, kg) VALUES (?, ?, ?)
  ON CONFLICT(user_id, date) DO UPDATE SET kg = excluded.kg`);
const insertHabit = db.prepare(`INSERT INTO habits (user_id, date, key, value) VALUES (?, ?, ?, ?)
  ON CONFLICT(user_id, date, key) DO UPDATE SET value = excluded.value`);
const insertSession = db.prepare(
  'INSERT INTO workout_sessions (user_id, date, day_id, sets, planned, completed, volume, minutes, ts) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)'
);

/* A backup carries a plan from an older app version — normalise it through the
   same validator the API uses, and keep the current plan if it doesn't survive. */
function importPlanAndWeek(userId, rawPlan, rawWeek) {
  let ids = getPlan(userId).map(d => d.id);
  if (Array.isArray(rawPlan) && rawPlan.length) {
    try {
      const days = planDays(rawPlan);
      setPlan(userId, days);
      ids = days.map(d => d.id);
    } catch (e) {
      console.warn('Import: Plan verworfen —', e.message);
    }
  }
  if (Array.isArray(rawWeek) && rawWeek.length === 7) {
    try {
      setWeek(userId, weekSchedule(rawWeek, ids));
    } catch (e) {
      console.warn('Import: Wochenplan verworfen —', e.message);
    }
  }
}

function importV18(userId, items) {
  wipeUserData(userId);
  importPlanAndWeek(userId, items.mv17_plan, items.mv17_week);
  const days = items.mv17_days || {};
  for (const [dayId, exMap] of Object.entries(days)) {
    for (const [exId, exData] of Object.entries(exMap)) {
      if (exData.note) insertNote.run(userId, dayId, exId, exData.note);
      for (const sess of exData.history || []) {
        const date = deToISO(sess.date);
        if (!date) continue;
        (sess.sets || []).forEach((s, i) => {
          insertLog.run(userId, dayId, exId, date, +s.kg || 0, +s.reps || 0, (sess.ts || Date.now()) + i);
        });
      }
    }
  }
  for (const w of items.mv17_weights || []) {
    const date = deToISO(w.date);
    if (date) insertWeight.run(userId, date, +w.kg);
  }
  for (const [d, h] of Object.entries(items.mv18_habits || {})) {
    const date = deToISO(d);
    if (!date) continue;
    for (const [key, val] of Object.entries(h)) insertHabit.run(userId, date, key, val ? 1 : 0);
  }
  for (const s of items.mv18_workout_sessions || []) {
    const date = deToISO(s.date);
    if (!date) continue;
    insertSession.run(userId, date, s.day, +s.sets || 0, +s.planned || 0, +s.completed || 0, +s.vol || 0, +s.minutes || 0, s.ts || Date.now());
  }
}

function importV1(userId, data) {
  wipeUserData(userId);
  importPlanAndWeek(userId, data.plan, data.week);
  for (const l of data.logs || []) {
    if (!isValidISODate(l.date)) continue;
    insertLog.run(userId, String(l.day_id), String(l.exercise_id), l.date, +l.kg || 0, +l.reps || 0, l.ts || Date.now());
  }
  for (const n of data.notes || []) insertNote.run(userId, String(n.day_id), String(n.exercise_id), String(n.note || ''));
  for (const w of data.weights || []) {
    if (isValidISODate(w.date) && +w.kg > 0) insertWeight.run(userId, w.date, +w.kg);
  }
  for (const [date, h] of Object.entries(data.habits || {})) {
    if (!isValidISODate(date)) continue;
    for (const [key, val] of Object.entries(h)) insertHabit.run(userId, date, key, val ? 1 : 0);
  }
  for (const s of data.sessions || []) {
    if (!isValidISODate(s.date)) continue;
    insertSession.run(userId, s.date, String(s.day_id), +s.sets || 0, +s.planned || 0, +s.completed || 0, +s.volume || 0, +s.minutes || 0, s.ts || Date.now());
  }
}

/* accepts the v18 localStorage backup (melih-training-backup-v18.json) and our own export format */
r.post('/:id/import', (req, res) => {
  const user = getUser(req.params.id);
  if (!user) return res.status(404).json({ error: 'user nicht gefunden' });
  const data = req.body;
  const isV18 = data?.items && Object.keys(data.items).some(k => /^mv1[78]_/.test(k));
  const isV1 = data?.version === 'training-app-v1';
  if (!isV18 && !isV1) return res.status(400).json({ error: 'unbekanntes Backup-Format' });

  // the import wipes before it writes — without a transaction a failure halfway
  // through would leave the profile empty
  db.exec('BEGIN IMMEDIATE');
  try {
    if (isV18) importV18(user.id, data.items);
    else importV1(user.id, data);
    db.exec('COMMIT');
    res.json({ ok: true });
  } catch (e) {
    db.exec('ROLLBACK');
    console.error('Import fehlgeschlagen:', e);
    res.status(400).json({ error: 'Import fehlgeschlagen: ' + e.message });
  }
});

export default r;
