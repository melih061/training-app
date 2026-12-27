import { Router } from 'express';
import {
  getDailyCheckin, getUser, listSavedMeals, removeSavedMeal, todayISO,
  upsertDailyCheckin, upsertSavedMeal, upsertWorkoutFeedback,
} from '../db.js';
import {
  BadRequest, maxAllowedDateISO, requireISODate,
  validateDailyCheckin, validateSavedMeal, validateWorkoutFeedback,
} from '../../shared/validate.js';

const r = Router();

r.get('/:id/daily', (req, res) => {
  const user = getUser(req.params.id);
  if (!user) return res.status(404).json({ error: 'Profil nicht gefunden' });
  const date = req.query.date ? requireISODate(req.query.date) : todayISO();
  res.json(getDailyCheckin(user.id, date));
});

r.put('/:id/daily/:date', (req, res) => {
  const user = getUser(req.params.id);
  if (!user) return res.status(404).json({ error: 'Profil nicht gefunden' });
  const date = requireISODate(req.params.date);
  if (date > maxAllowedDateISO(todayISO())) {
    throw new BadRequest('Datum darf nicht in der Zukunft liegen');
  }
  const patch = validateDailyCheckin(req.body);
  res.json(upsertDailyCheckin(user.id, date, patch));
});

r.put('/:id/workout-feedback', (req, res) => {
  const user = getUser(req.params.id);
  if (!user) return res.status(404).json({ error: 'Profil nicht gefunden' });
  const parsed = validateWorkoutFeedback(req.body);
  if (parsed.date > maxAllowedDateISO(todayISO())) {
    throw new BadRequest('Datum darf nicht in der Zukunft liegen');
  }
  const { date, dayId, ...patch } = parsed;
  res.json(upsertWorkoutFeedback(user.id, date, dayId, patch));
});

r.get('/:id/saved-meals', (req, res) => {
  const user = getUser(req.params.id);
  if (!user) return res.status(404).json({ error: 'Profil nicht gefunden' });
  res.json({ savedMeals: listSavedMeals(user.id) });
});

r.post('/:id/saved-meals', (req, res) => {
  const user = getUser(req.params.id);
  if (!user) return res.status(404).json({ error: 'Profil nicht gefunden' });
  const clean = validateSavedMeal(req.body);
  const meal = upsertSavedMeal(user.id, clean);
  res.status(201).json({ meal, savedMeals: listSavedMeals(user.id) });
});

r.delete('/:id/saved-meals/:mealId', (req, res) => {
  const user = getUser(req.params.id);
  if (!user) return res.status(404).json({ error: 'Profil nicht gefunden' });
  const mealId = String(req.params.mealId ?? '').trim();
  if (!mealId) throw new BadRequest('Mahlzeit-ID fehlt');
  removeSavedMeal(user.id, mealId);
  res.json({ ok: true, savedMeals: listSavedMeals(user.id) });
});

export default r;
