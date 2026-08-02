import { Router } from 'express';
import { db, getUser, getHabitsMap } from '../db.js';

const r = Router();

const iso = d => d.toLocaleDateString('sv-SE');

/* Monday of the ISO week containing date */
function weekStart(dateISO) {
  const d = new Date(dateISO + 'T12:00:00');
  d.setDate(d.getDate() - ((d.getDay() + 6) % 7));
  return iso(d);
}

/* weekly aggregates for the stats tab (default: last 12 weeks) */
r.get('/:id/stats', (req, res) => {
  const user = getUser(req.params.id);
  if (!user) return res.status(404).json({ error: 'user nicht gefunden' });
  // a negative or absurd ?weeks used to produce an empty array, which made the
  // client divide by zero and render NaN
  const requested = Math.round(Number(req.query.weeks));
  const weeksBack = Number.isFinite(requested) && requested > 0 ? Math.min(52, requested) : 12;

  const start = new Date();
  start.setDate(start.getDate() - ((start.getDay() + 6) % 7) - (weeksBack - 1) * 7);
  const startISO = iso(start);

  const weeks = [];
  const byWeek = {};
  for (let i = 0; i < weeksBack; i++) {
    const d = new Date(start);
    d.setDate(start.getDate() + i * 7);
    const ws = iso(d);
    const w = { weekStart: ws, volume: 0, sets: 0, minutes: 0, sessions: 0, days: new Set() };
    byWeek[ws] = w;
    weeks.push(w);
  }

  const logs = db.prepare(
    'SELECT date, kg, reps FROM set_logs WHERE user_id = ? AND date >= ?'
  ).all(user.id, startISO);
  for (const l of logs) {
    const w = byWeek[weekStart(l.date)];
    if (!w) continue;
    w.sets += 1;
    w.volume += l.kg * l.reps;
    w.days.add(l.date);
  }

  const sessions = db.prepare(
    'SELECT date, minutes FROM workout_sessions WHERE user_id = ? AND date >= ?'
  ).all(user.id, startISO);
  for (const s of sessions) {
    const w = byWeek[weekStart(s.date)];
    if (!w) continue;
    w.sessions += 1;
    w.minutes += s.minutes;
  }

  res.json(weeks.map(w => ({
    weekStart: w.weekStart,
    volume: Math.round(w.volume),
    sets: w.sets,
    minutes: w.minutes,
    sessions: w.sessions,
    trainingDays: w.days.size,
  })));
});

/* per-day activity for the calendar view: /calendar?month=2026-07 */
r.get('/:id/calendar', (req, res) => {
  const user = getUser(req.params.id);
  if (!user) return res.status(404).json({ error: 'user nicht gefunden' });
  const raw = String(req.query.month || '');
  const monthOk = /^\d{4}-\d{2}$/.test(raw) && +raw.slice(5, 7) >= 1 && +raw.slice(5, 7) <= 12;
  const month = monthOk ? raw : new Date().toLocaleDateString('sv-SE').slice(0, 7);
  const from = month + '-01', to = month + '-31';

  const days = {};
  const logs = db.prepare(`
    SELECT date, day_id, COUNT(*) AS sets, SUM(kg * reps) AS volume
    FROM set_logs WHERE user_id = ? AND date BETWEEN ? AND ?
    GROUP BY date, day_id
  `).all(user.id, from, to);
  for (const l of logs) {
    const d = (days[l.date] ??= { dayIds: [], sets: 0, volume: 0, habits: {}, weight: null, minutes: 0 });
    d.dayIds.push(l.day_id);
    d.sets += l.sets;
    d.volume += l.volume || 0;
  }
  const sessions = db.prepare(
    'SELECT date, SUM(minutes) AS minutes FROM workout_sessions WHERE user_id = ? AND date BETWEEN ? AND ? GROUP BY date'
  ).all(user.id, from, to);
  for (const s of sessions) {
    (days[s.date] ??= { dayIds: [], sets: 0, volume: 0, habits: {}, weight: null, minutes: 0 }).minutes = s.minutes;
  }
  const habits = getHabitsMap(user.id, from);
  for (const [date, h] of Object.entries(habits)) {
    if (date > to) continue;
    (days[date] ??= { dayIds: [], sets: 0, volume: 0, habits: {}, weight: null, minutes: 0 }).habits = h;
  }
  const weights = db.prepare(
    'SELECT date, kg FROM weights WHERE user_id = ? AND date BETWEEN ? AND ?'
  ).all(user.id, from, to);
  for (const w of weights) {
    (days[w.date] ??= { dayIds: [], sets: 0, volume: 0, habits: {}, weight: null, minutes: 0 }).weight = w.kg;
  }

  res.json({ month, days });
});

export default r;
