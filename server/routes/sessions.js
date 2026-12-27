import { Router } from 'express';
import { db, getUser, getPlan, todayISO } from '../db.js';
import { BadRequest, maxAllowedDateISO, num, requireISODate } from '../../shared/validate.js';

const r = Router();

const recent = userId => db.prepare(
  'SELECT * FROM workout_sessions WHERE user_id = ? ORDER BY ts DESC LIMIT 80'
).all(userId);

r.get('/:id/sessions', (req, res) => {
  const user = getUser(req.params.id);
  if (!user) return res.status(404).json({ error: 'Profil nicht gefunden' });
  res.json(recent(user.id));
});

r.post('/:id/sessions', (req, res) => {
  const user = getUser(req.params.id);
  if (!user) return res.status(404).json({ error: 'Profil nicht gefunden' });
  const dayId = String(req.body?.dayId ?? '').trim();
  if (!dayId) throw new BadRequest('dayId fehlt');
  if (dayId !== 'cardio' && !getPlan(user.id).some(d => d.id === dayId)) {
    throw new BadRequest(`unbekannter Trainingstag "${dayId}"`);
  }

  const date = req.body?.date === undefined ? todayISO() : requireISODate(req.body.date);
  if (date > maxAllowedDateISO(todayISO())) throw new BadRequest('Datum darf nicht in der Zukunft liegen');

  const int = (v, max, field) => Math.round(num(v, { min: 0, max, field, fallback: 0 }));
  db.prepare(
    'INSERT INTO workout_sessions (user_id, date, day_id, sets, planned, completed, volume, minutes, ts) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)'
  ).run(
    user.id, date, dayId,
    int(req.body?.sets, 500, 'sets'),
    int(req.body?.planned, 500, 'planned'),
    int(req.body?.completed, 500, 'completed'),
    Math.round(num(req.body?.volume, { min: 0, max: 1e7, field: 'volume', fallback: 0 })),
    int(req.body?.minutes, 1440, 'minutes'),
    Date.now(),
  );
  res.status(201).json(recent(user.id));
});

r.delete('/:id/sessions/:sessionId', (req, res) => {
  const user = getUser(req.params.id);
  if (!user) return res.status(404).json({ error: 'Profil nicht gefunden' });
  db.prepare('DELETE FROM workout_sessions WHERE id = ? AND user_id = ?').run(req.params.sessionId, user.id);
  res.json(recent(user.id));
});

export default r;
