import { Router } from 'express';
import { db, getUser, getPlan, todayISO } from '../db.js';
import { buildAnalytics, buildWorkouts } from '../../shared/report.js';

const r = Router();

const setLogsOf = userId => db.prepare(
  'SELECT day_id, exercise_id, date, kg, reps, ts FROM set_logs WHERE user_id = ? ORDER BY date ASC, ts ASC'
).all(userId);

/* Thin wrappers: read the rows, hand them to the shared builder. The maths
   lives in shared/ so the browser-only build produces identical numbers from
   the same code rather than a second implementation that could drift. */
r.get('/:id/analytics', (req, res) => {
  const user = getUser(req.params.id);
  if (!user) return res.status(404).json({ error: 'user nicht gefunden' });

  const requested = Math.round(Number(req.query.weeks));
  const weeks = Number.isFinite(requested) && requested > 0 ? Math.min(52, requested) : 12;

  res.json(buildAnalytics({
    setLogs: setLogsOf(user.id),
    plan: getPlan(user.id),
    weights: db.prepare('SELECT date, kg FROM weights WHERE user_id = ? ORDER BY date ASC').all(user.id),
    startWeight: user.start_weight ?? null,
    weeks,
    today: todayISO(),
  }));
});

r.get('/:id/workouts', (req, res) => {
  const user = getUser(req.params.id);
  if (!user) return res.status(404).json({ error: 'user nicht gefunden' });
  const limit = Math.min(200, Math.max(1, Math.round(Number(req.query.limit)) || 60));

  res.json(buildWorkouts({
    setLogs: setLogsOf(user.id),
    plan: getPlan(user.id),
    sessions: db.prepare('SELECT date, day_id, minutes FROM workout_sessions WHERE user_id = ?').all(user.id),
    limit,
  }));
});

export default r;
