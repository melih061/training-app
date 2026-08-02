import { Router } from 'express';
import { db, getUser, todayISO } from '../db.js';
import { BadRequest, isValidISODate, num } from '../../shared/validate.js';

const r = Router();

const recent = userId => db.prepare(
  'SELECT date, kg FROM weights WHERE user_id = ? ORDER BY date DESC LIMIT 90'
).all(userId);

r.get('/:id/weights', (req, res) => {
  const user = getUser(req.params.id);
  if (!user) return res.status(404).json({ error: 'user nicht gefunden' });
  res.json(db.prepare('SELECT date, kg FROM weights WHERE user_id = ? ORDER BY date DESC').all(user.id));
});

r.post('/:id/weights', (req, res) => {
  const user = getUser(req.params.id);
  if (!user) return res.status(404).json({ error: 'user nicht gefunden' });
  const kg = Math.round(num(req.body?.kg, { min: 30, max: 300, field: 'kg' }) * 10) / 10;
  const date = req.body?.date && isValidISODate(req.body.date) ? req.body.date : todayISO();
  if (date > todayISO()) throw new BadRequest('Datum darf nicht in der Zukunft liegen');

  db.prepare(`INSERT INTO weights (user_id, date, kg) VALUES (?, ?, ?)
              ON CONFLICT(user_id, date) DO UPDATE SET kg = excluded.kg`)
    .run(user.id, date, kg);
  res.status(201).json(recent(user.id));
});

r.delete('/:id/weights/:date', (req, res) => {
  const user = getUser(req.params.id);
  if (!user) return res.status(404).json({ error: 'user nicht gefunden' });
  if (!isValidISODate(req.params.date)) throw new BadRequest('ungültiges Datum');
  db.prepare('DELETE FROM weights WHERE user_id = ? AND date = ?').run(user.id, req.params.date);
  res.json(recent(user.id));
});

export default r;
