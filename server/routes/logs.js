import { Router } from 'express';
import { db, getUser, getPlan, getStreak, todayISO } from '../db.js';
import { BadRequest, maxAllowedDateISO, num, requireISODate, SET_TYPES } from '../../shared/validate.js';

const r = Router();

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
  'SELECT id, kg, reps, set_type AS setType, rir FROM set_logs WHERE user_id = ? AND day_id = ? AND exercise_id = ? AND date = ? ORDER BY ts ASC, id ASC'
).all(userId, dayId, exerciseId, date);

function parseSetType(raw) {
  if (raw === undefined || raw === null || raw === '') return 'working';
  const s = String(raw).trim();
  if (!SET_TYPES.includes(s)) throw new BadRequest(`unbekannter Satz-Typ "${s}"`);
  return s;
}

function parseRir(raw) {
  if (raw === undefined || raw === null || raw === '') return null;
  const n = Math.round(num(raw, { min: 0, max: 4, field: 'RIR' }));
  return n;
}

r.post('/:id/logs', (req, res) => {
  const user = getUser(req.params.id);
  if (!user) return res.status(404).json({ error: 'Profil nicht gefunden' });
  const { dayId, exerciseId } = requireExercise(user.id, req.body?.dayId, req.body?.exerciseId);
  const kg = num(req.body?.kg, { min: 0, max: 1000, field: 'Gewicht', fallback: 0 });
  const reps = Math.round(num(req.body?.reps, { min: 0, max: 1000, field: 'Wiederholungen', fallback: 0 }));
  if (!kg && !reps) throw new BadRequest('Gewicht oder Wiederholungen angeben');
  const setType = parseSetType(req.body?.setType ?? req.body?.set_type);
  const rir = parseRir(req.body?.rir);

  const date = req.body?.date === undefined ? todayISO() : requireISODate(req.body.date);
  if (date > maxAllowedDateISO(todayISO())) throw new BadRequest('Datum darf nicht in der Zukunft liegen');

  const { lastInsertRowid: id } = db.prepare(
    'INSERT INTO set_logs (user_id, day_id, exercise_id, date, kg, reps, set_type, rir, ts) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)'
  ).run(user.id, dayId, exerciseId, date, kg, reps, setType, rir, Date.now());

  res.status(201).json({
    id, date,
    sets: setsFor(user.id, dayId, exerciseId, date),
    streak: getStreak(user.id),
  });
});

/* Edit any individual set (live or historical typo correction) */
r.patch('/:id/logs/:logId', (req, res) => {
  const user = getUser(req.params.id);
  if (!user) return res.status(404).json({ error: 'Profil nicht gefunden' });
  const existing = db.prepare('SELECT * FROM set_logs WHERE id = ? AND user_id = ?').get(req.params.logId, user.id);
  if (!existing) return res.status(404).json({ error: 'Satz nicht gefunden' });

  const kg = req.body?.kg !== undefined ? num(req.body.kg, { min: 0, max: 1000, field: 'Gewicht' }) : existing.kg;
  const reps = req.body?.reps !== undefined ? Math.round(num(req.body.reps, { min: 0, max: 1000, field: 'Wiederholungen' })) : existing.reps;
  if (!kg && !reps) throw new BadRequest('Gewicht oder Wiederholungen angeben');
  const setType = req.body?.setType !== undefined || req.body?.set_type !== undefined
    ? parseSetType(req.body.setType ?? req.body.set_type) : existing.set_type;
  const rir = req.body?.rir !== undefined ? parseRir(req.body.rir) : existing.rir;

  db.prepare('UPDATE set_logs SET kg = ?, reps = ?, set_type = ?, rir = ? WHERE id = ? AND user_id = ?')
    .run(kg, reps, setType, rir, existing.id, user.id);

  res.json({
    id: existing.id,
    date: existing.date,
    sets: setsFor(user.id, existing.day_id, existing.exercise_id, existing.date),
    streak: getStreak(user.id),
  });
});

r.delete('/:id/logs/last', (req, res) => {
  const user = getUser(req.params.id);
  if (!user) return res.status(404).json({ error: 'Profil nicht gefunden' });
  const dayId = String(req.query.dayId ?? '').trim();
  const exerciseId = String(req.query.exerciseId ?? '').trim();
  if (!dayId || !exerciseId) throw new BadRequest('dayId/exerciseId fehlt');
  const date = req.query.date === undefined ? todayISO() : requireISODate(req.query.date);

  const last = db.prepare(
    'SELECT id FROM set_logs WHERE user_id = ? AND day_id = ? AND exercise_id = ? AND date = ? ORDER BY ts DESC, id DESC LIMIT 1'
  ).get(user.id, dayId, exerciseId, date);
  if (last) db.prepare('DELETE FROM set_logs WHERE id = ?').run(last.id);

  res.json({ date, sets: setsFor(user.id, dayId, exerciseId, date), streak: getStreak(user.id) });
});

/* Delete any individual set by id (registered AFTER /logs/last for Express 5) */
r.delete('/:id/logs/:logId', (req, res) => {
  const user = getUser(req.params.id);
  if (!user) return res.status(404).json({ error: 'Profil nicht gefunden' });
  const logId = Number(req.params.logId);
  if (!Number.isInteger(logId) || logId <= 0) throw new BadRequest('Ungültige Satz-ID');
  const existing = db.prepare('SELECT * FROM set_logs WHERE id = ? AND user_id = ?').get(logId, user.id);
  if (!existing) return res.status(404).json({ error: 'Satz nicht gefunden' });
  db.prepare('DELETE FROM set_logs WHERE id = ? AND user_id = ?').run(existing.id, user.id);
  res.json({
    deleted: existing.id,
    date: existing.date,
    sets: setsFor(user.id, existing.day_id, existing.exercise_id, existing.date),
    streak: getStreak(user.id),
  });
});

r.put('/:id/notes', (req, res) => {
  const user = getUser(req.params.id);
  if (!user) return res.status(404).json({ error: 'Profil nicht gefunden' });
  const { dayId, exerciseId } = requireExercise(user.id, req.body?.dayId, req.body?.exerciseId);
  const note = String(req.body?.note ?? '').slice(0, 2000);
  db.prepare(`INSERT INTO exercise_notes (user_id, day_id, exercise_id, note) VALUES (?, ?, ?, ?)
              ON CONFLICT(user_id, day_id, exercise_id) DO UPDATE SET note = excluded.note`)
    .run(user.id, dayId, exerciseId, note);
  res.json({ ok: true });
});

export default r;
