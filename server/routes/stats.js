import { Router } from 'express';
import { db, getUser, getSetLogs, todayISO } from '../db.js';
import { buildCalendar, buildStats } from '../../shared/report.js';

const r = Router();

r.get('/:id/stats', (req, res) => {
  const user = getUser(req.params.id);
  if (!user) return res.status(404).json({ error: 'Profil nicht gefunden' });
  const requested = Math.round(Number(req.query.weeks));
  const weeks = Number.isFinite(requested) && requested > 0 ? Math.min(52, requested) : 12;

  res.json(buildStats({
    setLogs: getSetLogs(user.id),
    sessions: db.prepare('SELECT date, minutes FROM workout_sessions WHERE user_id = ?').all(user.id),
    weeks,
    today: todayISO(),
  }));
});

r.get('/:id/calendar', (req, res) => {
  const user = getUser(req.params.id);
  if (!user) return res.status(404).json({ error: 'Profil nicht gefunden' });
  const raw = String(req.query.month || '');
  const monthOk = /^\d{4}-\d{2}$/.test(raw) && +raw.slice(5, 7) >= 1 && +raw.slice(5, 7) <= 12;
  const month = monthOk ? raw : todayISO().slice(0, 7);
  const from = month + '-01', to = month + '-31';

  res.json(buildCalendar({
    setLogs: db.prepare(
      'SELECT day_id, exercise_id, date, kg, reps, set_type, rir, ts FROM set_logs WHERE user_id = ? AND date BETWEEN ? AND ?'
    ).all(user.id, from, to),
    sessions: db.prepare(
      'SELECT date, day_id, minutes FROM workout_sessions WHERE user_id = ? AND date BETWEEN ? AND ?'
    ).all(user.id, from, to),
    habits: db.prepare(
      'SELECT date, key, value FROM habits WHERE user_id = ? AND date BETWEEN ? AND ?'
    ).all(user.id, from, to),
    weights: db.prepare(
      'SELECT date, kg FROM weights WHERE user_id = ? AND date BETWEEN ? AND ?'
    ).all(user.id, from, to),
    month,
  }));
});

export default r;
