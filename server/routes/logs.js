import { Router } from 'express';
import { db, getUser, getPlan, getStreak, todayISO } from '../db.js';
import { BadRequest, num, requireISODate, isValidISODate } from '../../shared/validate.js';

const r = Router();

/* A set only makes sense against an exercise that exists in the plan — otherwise
   it becomes an orphan row that never shows up anywhere but skews the stats. */
function requireExercise(userId, dayId, exerciseId) {
  const id = String(dayId ?? '').trim();
  const exId = String(exerciseId ?? '').trim();
  if (!id || !exId) throw new BadRequest('dayId/exerciseId fehlt');
  const day = getPlan(userId).find(d => d.id === id);
  if (!day) throw new BadRequest(`unbekannter Trainingstag "${id}"`);
  if (!day.exercises.some(e => e.id === exId)) throw new BadRequest(`unbekannte Übung "${exId}"`);
  return { dayId: id, exerciseId: exId };
}

const setsFor = (userId, dayId, exerciseId, date) => db.prepare(
  'SELECT kg, reps FROM set_logs WHERE user_id = ? AND day_id = ? AND exercise_id = ? AND date = ? ORDER BY ts'
).all(userId, dayId, exerciseId, date);

r.post('/:id/logs', (req, res) => {
  const user = getUser(req.params.id);
  if (!user) return res.status(404).json({ error: 'user nicht gefunden' });
  const { dayId, exerciseId } = requireExercise(user.id, req.body?.dayId, req.body?.exerciseId);
  const kg = num(req.body?.kg, { min: 0, max: 1000, field: 'kg', fallback: 0 });
  const reps = Math.round(num(req.body?.reps, { min: 0, max: 1000, field: 'reps', fallback: 0 }));
  if (!kg && !reps) throw new BadRequest('Gewicht oder Wiederholungen angeben');

  // backdating is allowed so a forgotten session can still be entered
  const date = req.body?.date === undefined ? todayISO() : requireISODate(req.body.date);
  if (date > todayISO()) throw new BadRequest('Datum darf nicht in der Zukunft liegen');

  db.prepare(
    'INSERT INTO set_logs (user_id, day_id, exercise_id, date, kg, reps, ts) VALUES (?, ?, ?, ?, ?, ?, ?)'
  ).run(user.id, dayId, exerciseId, date, kg, reps, Date.now());

  res.status(201).json({ date, sets: setsFor(user.id, dayId, exerciseId, date), streak: getStreak(user.id) });
});

r.delete('/:id/logs/last', (req, res) => {
  const user = getUser(req.params.id);
  if (!user) return res.status(404).json({ error: 'user nicht gefunden' });
  const dayId = String(req.query.dayId ?? '').trim();
  const exerciseId = String(req.query.exerciseId ?? '').trim();
  if (!dayId || !exerciseId) throw new BadRequest('dayId/exerciseId fehlt');
  const date = req.query.date && isValidISODate(req.query.date) ? req.query.date : todayISO();

  const last = db.prepare(
    'SELECT id FROM set_logs WHERE user_id = ? AND day_id = ? AND exercise_id = ? AND date = ? ORDER BY ts DESC LIMIT 1'
  ).get(user.id, dayId, exerciseId, date);
  if (last) db.prepare('DELETE FROM set_logs WHERE id = ?').run(last.id);

  res.json({ date, sets: setsFor(user.id, dayId, exerciseId, date), streak: getStreak(user.id) });
});

r.put('/:id/notes', (req, res) => {
  const user = getUser(req.params.id);
  if (!user) return res.status(404).json({ error: 'user nicht gefunden' });
  const { dayId, exerciseId } = requireExercise(user.id, req.body?.dayId, req.body?.exerciseId);
  const note = String(req.body?.note ?? '').slice(0, 2000);
  db.prepare(`INSERT INTO exercise_notes (user_id, day_id, exercise_id, note) VALUES (?, ?, ?, ?)
              ON CONFLICT(user_id, day_id, exercise_id) DO UPDATE SET note = excluded.note`)
    .run(user.id, dayId, exerciseId, note);
  res.json({ ok: true });
});

export default r;
