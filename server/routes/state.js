import { Router } from 'express';
import { db, getUser, getPlan, getWeek, getLogsGrouped, getStreak, getPRs, getHabitsMap, todayISO } from '../db.js';
import { publicUser } from './users.js';

const r = Router();

/* one bootstrap call: everything the client needs to render */
r.get('/:id/state', (req, res) => {
  const user = getUser(req.params.id);
  if (!user) return res.status(404).json({ error: 'user nicht gefunden' });
  const since = new Date(Date.now() - 60 * 86400000).toLocaleDateString('sv-SE');
  res.json({
    user: publicUser(user),
    today: todayISO(),
    plan: getPlan(user.id),
    week: getWeek(user.id),
    logs: getLogsGrouped(user.id),
    weights: db.prepare('SELECT date, kg FROM weights WHERE user_id = ? ORDER BY date DESC LIMIT 90').all(user.id),
    habits: getHabitsMap(user.id, since),
    sessions: db.prepare('SELECT * FROM workout_sessions WHERE user_id = ? ORDER BY ts DESC LIMIT 80').all(user.id),
    streak: getStreak(user.id),
    prs: getPRs(user.id),
  });
});

export default r;
