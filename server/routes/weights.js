import { Router } from 'express';
import { db, getUser, todayISO } from '../db.js';
import { BadRequest, isValidISODate, maxAllowedDateISO, num, requireISODate } from '../../shared/validate.js';

const r = Router();

const recent = userId => db.prepare(
  'SELECT date, kg FROM weights WHERE user_id = ? ORDER BY date DESC LIMIT 90'
).all(userId);

r.get('/:id/weights', (req, res) => {
  const user = getUser(req.params.id);
  if (!user) return res.status(404).json({ error: 'Profil nicht gefunden' });
  res.json(db.prepare('SELECT date, kg FROM weights WHERE user_id = ? ORDER BY date DESC').all(user.id));
});

r.post('/:id/weights', (req, res) => {
  const user = getUser(req.params.id);
  if (!user) return res.status(404).json({ error: 'Profil nicht gefunden' });
  const kg = Math.round(num(req.body?.kg, { min: 30, max: 300, field: 'Gewicht' }) * 10) / 10;
  const date = req.body?.date === undefined ? todayISO() : requireISODate(req.body.date);
  if (date > maxAllowedDateISO(todayISO())) throw new BadRequest('Datum darf nicht in der Zukunft liegen');

  db.prepare(`INSERT INTO weights (user_id, date, kg) VALUES (?, ?, ?)
              ON CONFLICT(user_id, date) DO UPDATE SET kg = excluded.kg`)
    .run(user.id, date, kg);
  res.status(201).json(recent(user.id));
});

r.delete('/:id/weights/:date', (req, res) => {
  const user = getUser(req.params.id);
  if (!user) return res.status(404).json({ error: 'Profil nicht gefunden' });
  if (!isValidISODate(req.params.date)) throw new BadRequest('ungültiges Datum');
  db.prepare('DELETE FROM weights WHERE user_id = ? AND date = ?').run(user.id, req.params.date);
  res.json(recent(user.id));
});

const recentMeas = userId => db.prepare(
  'SELECT date, waist_cm AS waistCm FROM measurements WHERE user_id = ? ORDER BY date DESC LIMIT 90'
).all(userId);

r.get('/:id/measurements', (req, res) => {
  const user = getUser(req.params.id);
  if (!user) return res.status(404).json({ error: 'Profil nicht gefunden' });
  res.json(db.prepare('SELECT date, waist_cm AS waistCm FROM measurements WHERE user_id = ? ORDER BY date DESC').all(user.id));
});

r.post('/:id/measurements', (req, res) => {
  const user = getUser(req.params.id);
  if (!user) return res.status(404).json({ error: 'Profil nicht gefunden' });
  const waistCm = Math.round(num(req.body?.waistCm ?? req.body?.waist_cm, { min: 40, max: 200, field: 'Taillenumfang' }) * 10) / 10;
  const date = req.body?.date === undefined ? todayISO() : requireISODate(req.body.date);
  if (date > maxAllowedDateISO(todayISO())) throw new BadRequest('Datum darf nicht in der Zukunft liegen');

  db.prepare(`INSERT INTO measurements (user_id, date, waist_cm) VALUES (?, ?, ?)
              ON CONFLICT(user_id, date) DO UPDATE SET waist_cm = excluded.waist_cm`)
    .run(user.id, date, waistCm);
  res.status(201).json(recentMeas(user.id));
});

r.delete('/:id/measurements/:date', (req, res) => {
  const user = getUser(req.params.id);
  if (!user) return res.status(404).json({ error: 'Profil nicht gefunden' });
  if (!isValidISODate(req.params.date)) throw new BadRequest('ungültiges Datum');
  db.prepare('DELETE FROM measurements WHERE user_id = ? AND date = ?').run(user.id, req.params.date);
  res.json(recentMeas(user.id));
});

export default r;
