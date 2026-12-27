import { Router } from 'express';
import { db, getUser, setPlan, setPlanDefaults, setWeek, getPlan, getWeek, getPlanDefaults, tx } from '../db.js';
import { BadRequest, planDays, weekSchedule } from '../../shared/validate.js';
import { PLAN_TEMPLATES } from '../../shared/seed-data.js';

const r = Router();

r.put('/:id/plan', (req, res) => {
  const user = getUser(req.params.id);
  if (!user) return res.status(404).json({ error: 'Profil nicht gefunden' });
  const days = planDays(req.body?.days);
  tx(() => {
    setPlan(user.id, days);
    const ids = new Set(days.map(d => d.id));
    const week = getWeek(user.id);
    const repaired = week.filter(w => !ids.has(w.id) && w.id !== 'cardio' && w.id !== 'rest');
    if (repaired.length) setWeek(user.id, repaired.map(w => ({ dow: w.dow, id: 'rest' })));
  });
  res.json({ plan: getPlan(user.id), week: getWeek(user.id) });
});

r.post('/:id/plan/template', (req, res) => {
  const user = getUser(req.params.id);
  if (!user) return res.status(404).json({ error: 'Profil nicht gefunden' });
  const tpl = PLAN_TEMPLATES.find(t => t.key === req.body?.template);
  if (!tpl) throw new BadRequest('Unbekannte Trainingsplan-Vorlage');
  tx(() => {
    setPlan(user.id, tpl.days);
    setPlanDefaults(user.id, tpl.days);
    setWeek(user.id, tpl.week);
    db.prepare('UPDATE users SET subtitle = ? WHERE id = ?').run(tpl.subtitle, user.id);
  });
  res.json({ plan: getPlan(user.id), week: getWeek(user.id), subtitle: tpl.subtitle });
});

r.get('/:id/plan/defaults', (req, res) => {
  const user = getUser(req.params.id);
  if (!user) return res.status(404).json({ error: 'Profil nicht gefunden' });
  res.json({ defaults: getPlanDefaults(user.id) });
});

r.put('/:id/week', (req, res) => {
  const user = getUser(req.params.id);
  if (!user) return res.status(404).json({ error: 'Profil nicht gefunden' });
  const planIds = getPlan(user.id).map(d => d.id);
  const week = weekSchedule(req.body?.week, planIds);
  tx(() => setWeek(user.id, week));
  res.json({ week: getWeek(user.id) });
});

export default r;
