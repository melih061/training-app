import { Router } from 'express';
import { db, getUser, todayISO } from '../db.js';
import { BadRequest, HABIT_KEYS, maxAllowedDateISO, requireISODate } from '../../shared/validate.js';

const r = Router();
export { HABIT_KEYS };

r.put('/:id/habits/:date', (req, res) => {
  const user = getUser(req.params.id);
  if (!user) return res.status(404).json({ error: 'Profil nicht gefunden' });
  const date = requireISODate(req.params.date);
  if (date > maxAllowedDateISO(todayISO())) throw new BadRequest('Datum darf nicht in der Zukunft liegen');
  const key = String(req.body?.key ?? '').trim();
  if (!HABIT_KEYS.includes(key)) throw new BadRequest(`unbekannter Habit "${key}"`);
  const value = !!req.body?.value;

  db.prepare(`INSERT INTO habits (user_id, date, key, value) VALUES (?, ?, ?, ?)
              ON CONFLICT(user_id, date, key) DO UPDATE SET value = excluded.value`)
    .run(user.id, date, key, value ? 1 : 0);
  res.json({ ok: true, date, key, value });
});

export default r;
