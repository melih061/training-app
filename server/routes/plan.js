import { Router } from 'express';
import { getUser, setPlan, setWeek, getPlan, getWeek, getPlanDefaults } from '../db.js';
import { planDays, weekSchedule } from '../../shared/validate.js';

const r = Router();

r.put('/:id/plan', (req, res) => {
  const user = getUser(req.params.id);
  if (!user) return res.status(404).json({ error: 'user nicht gefunden' });
  const days = planDays(req.body?.days);
  setPlan(user.id, days);
  // deleting a day the week pointed at would strand the schedule — repair it here
  const ids = new Set(days.map(d => d.id));
  const week = getWeek(user.id);
  const repaired = week.filter(w => !ids.has(w.id) && w.id !== 'cardio' && w.id !== 'rest');
  if (repaired.length) setWeek(user.id, repaired.map(w => ({ dow: w.dow, id: 'rest' })));
  res.json({ plan: getPlan(user.id), week: getWeek(user.id) });
});

r.get('/:id/plan/defaults', (req, res) => {
  const user = getUser(req.params.id);
  if (!user) return res.status(404).json({ error: 'user nicht gefunden' });
  res.json({ defaults: getPlanDefaults(user.id) });
});

r.put('/:id/week', (req, res) => {
  const user = getUser(req.params.id);
  if (!user) return res.status(404).json({ error: 'user nicht gefunden' });
  const planIds = getPlan(user.id).map(d => d.id);
  const week = weekSchedule(req.body?.week, planIds);
  setWeek(user.id, week);
  res.json({ week: getWeek(user.id) });
});

export default r;
