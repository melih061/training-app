import { Router } from 'express';
import { db, getUser, getPlan, getSetLogs, getWeek, todayISO } from '../db.js';
import { buildAnalytics, buildWorkouts } from '../../shared/report.js';

const r = Router();

const safeParse = raw => {
  try { return JSON.parse(raw || '{}'); } catch { return {}; }
};

r.get('/:id/analytics', (req, res) => {
  const user = getUser(req.params.id);
  if (!user) return res.status(404).json({ error: 'Profil nicht gefunden' });

  const requested = Math.round(Number(req.query.weeks));
  const weeks = Number.isFinite(requested) && requested > 0 ? Math.min(52, requested) : 12;
  const prefs = safeParse(user.prefs);

  res.json(buildAnalytics({
    setLogs: getSetLogs(user.id),
    plan: getPlan(user.id),
    weights: db.prepare('SELECT date, kg FROM weights WHERE user_id = ? ORDER BY date ASC').all(user.id),
    measurements: db.prepare('SELECT date, waist_cm FROM measurements WHERE user_id = ? ORDER BY date ASC').all(user.id),
    startWeight: user.start_weight ?? null,
    goalWeight: user.goal_weight ?? null,
    macros: safeParse(user.macros),
    week: getWeek(user.id),
    weeks,
    today: todayISO(),
    deloadWeeks: Array.isArray(prefs.deloadWeeks) ? prefs.deloadWeeks : [],
  }));
});

r.get('/:id/workouts', (req, res) => {
  const user = getUser(req.params.id);
  if (!user) return res.status(404).json({ error: 'Profil nicht gefunden' });
  const limit = Math.min(200, Math.max(1, Math.round(Number(req.query.limit)) || 60));

  res.json(buildWorkouts({
    setLogs: getSetLogs(user.id),
    plan: getPlan(user.id),
    sessions: db.prepare('SELECT date, day_id, minutes FROM workout_sessions WHERE user_id = ?').all(user.id),
    limit,
  }));
});

export default r;
