import { Router } from 'express';
import { db, getHabitsMap, getUser, todayISO } from '../db.js';
import { BadRequest, maxAllowedDateISO, num, requireISODate } from '../../shared/validate.js';

const r = Router();

const listFor = (userId, date) => db.prepare(
  'SELECT id, date, meal_key AS mealKey, label, kcal, prot, carb, fat, grams, source, food_id AS foodId, ts FROM nutrition_logs WHERE user_id = ? AND date = ? ORDER BY ts ASC, id ASC'
).all(userId, date);

const sumEntries = entries => entries.reduce(
  (a, e) => ({ kcal: a.kcal + e.kcal, prot: a.prot + e.prot, carb: a.carb + e.carb, fat: a.fat + e.fat }),
  { kcal: 0, prot: 0, carb: 0, fat: 0 }
);

const userMacros = user => {
  try { return JSON.parse(user.macros || '{}'); } catch { return {}; }
};

r.get('/:id/nutrition', (req, res) => {
  const user = getUser(req.params.id);
  if (!user) return res.status(404).json({ error: 'Profil nicht gefunden' });
  const date = req.query.date ? requireISODate(req.query.date) : todayISO();
  const entries = listFor(user.id, date);
  res.json({ date, entries, totals: sumEntries(entries) });
});

r.get('/:id/nutrition/history', (req, res) => {
  const user = getUser(req.params.id);
  if (!user) return res.status(404).json({ error: 'Profil nicht gefunden' });
  const days = Math.min(90, Math.max(1, Math.round(Number(req.query.days)) || 14));
  const since = new Date(Date.now() - (days - 1) * 86400000).toLocaleDateString('sv-SE');
  const rows = db.prepare(
    'SELECT date, SUM(kcal) AS kcal, SUM(prot) AS prot, SUM(carb) AS carb, SUM(fat) AS fat, COUNT(*) AS count FROM nutrition_logs WHERE user_id = ? AND date >= ? GROUP BY date ORDER BY date ASC'
  ).all(user.id, since);
  res.json({ days, since, history: rows });
});

r.post('/:id/nutrition/copy-yesterday', (req, res) => {
  const user = getUser(req.params.id);
  if (!user) return res.status(404).json({ error: 'Profil nicht gefunden' });
  const today = req.body?.date ? requireISODate(req.body.date) : todayISO();
  const [y, m, d] = today.split('-').map(Number);
  const prev = new Date(Date.UTC(y, m - 1, d - 1)).toISOString().slice(0, 10);
  const prevEntries = listFor(user.id, prev);
  if (!prevEntries.length) {
    throw new BadRequest('Gestern wurden keine Mahlzeiten erfasst');
  }
  const insert = db.prepare(
    'INSERT INTO nutrition_logs (user_id, date, meal_key, label, kcal, prot, carb, fat, grams, source, food_id, ts) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)'
  );
  const now = Date.now();
  for (const e of prevEntries) {
    insert.run(user.id, today, e.mealKey, e.label, e.kcal, e.prot, e.carb, e.fat, e.grams ?? null, e.source || 'quick', e.foodId ?? null, now);
  }
  const entries = listFor(user.id, today);
  const totals = sumEntries(entries);
  const protGoal = Number(userMacros(user).prot) || 150;
  let proteinAutoChecked = false;
  if (totals.prot >= Math.round(protGoal * 0.9)) {
    db.prepare(`INSERT INTO habits (user_id, date, key, value) VALUES (?, ?, 'protein', 1)
                ON CONFLICT(user_id, date, key) DO UPDATE SET value = 1`).run(user.id, today);
    proteinAutoChecked = true;
  }
  res.status(201).json({
    date: today,
    copied: prevEntries.length,
    entries,
    totals,
    proteinAutoChecked,
    habits: getHabitsMap(user.id, today, today)[today] ?? {},
  });
});

r.post('/:id/nutrition', (req, res) => {
  const user = getUser(req.params.id);
  if (!user) return res.status(404).json({ error: 'Profil nicht gefunden' });
  const date = req.body?.date === undefined ? todayISO() : requireISODate(req.body.date);
  if (date > maxAllowedDateISO(todayISO())) throw new BadRequest('Datum darf nicht in der Zukunft liegen');

  const mealKey = String(req.body?.mealKey ?? req.body?.meal_key ?? 'quick').trim().slice(0, 32) || 'quick';
  const label = String(req.body?.label ?? '').trim().slice(0, 80) || 'Eintrag';
  const kcal = Math.round(num(req.body?.kcal, { min: 0, max: 5000, field: 'Kalorien', fallback: 0 }));
  const prot = Math.round(num(req.body?.prot, { min: 0, max: 300, field: 'Protein', fallback: 0 }));
  const carb = Math.round(num(req.body?.carb, { min: 0, max: 600, field: 'Kohlenhydrate', fallback: 0 }));
  const fat = Math.round(num(req.body?.fat, { min: 0, max: 250, field: 'Fett', fallback: 0 }));
  if (!kcal && !prot && !carb && !fat) throw new BadRequest('Mindestens Kalorien oder Makros angeben');

  const grams = req.body?.grams !== undefined && req.body?.grams !== null && req.body?.grams !== ''
    ? Math.round(num(req.body.grams, { min: 1, max: 5000, field: 'Gramm', fallback: 0 })) || null
    : null;
  const allowedSources = ['quick', 'search', 'barcode', 'camera', 'recipe', 'agent', 'custom'];
  const source = allowedSources.includes(req.body?.source) ? req.body.source : 'quick';
  const foodId = req.body?.foodId ? String(req.body.foodId).trim().slice(0, 64) : null;

  db.prepare(
    'INSERT INTO nutrition_logs (user_id, date, meal_key, label, kcal, prot, carb, fat, grams, source, food_id, ts) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)'
  ).run(user.id, date, mealKey, label, kcal, prot, carb, fat, grams, source, foodId, Date.now());

  const entries = listFor(user.id, date);
  const totals = sumEntries(entries);

  /* Auto-check the daily protein habit once >= 90% of daily protein goal is logged */
  const protGoal = Number(userMacros(user).prot) || 150;
  let proteinAutoChecked = false;
  if (totals.prot >= Math.round(protGoal * 0.9)) {
    db.prepare(`INSERT INTO habits (user_id, date, key, value) VALUES (?, ?, 'protein', 1)
                ON CONFLICT(user_id, date, key) DO UPDATE SET value = 1`).run(user.id, date);
    proteinAutoChecked = true;
  }

  res.status(201).json({
    date,
    entries,
    totals,
    proteinAutoChecked,
    habits: getHabitsMap(user.id, date, date)[date] ?? {},
  });
});

r.delete('/:id/nutrition/:entryId', (req, res) => {
  const user = getUser(req.params.id);
  if (!user) return res.status(404).json({ error: 'Profil nicht gefunden' });
  const entryId = Number(req.params.entryId);
  if (!Number.isInteger(entryId) || entryId <= 0) throw new BadRequest('Ungültige Eintrags-ID');
  const existing = db.prepare('SELECT id, date FROM nutrition_logs WHERE id = ? AND user_id = ?').get(entryId, user.id);
  if (!existing) return res.status(404).json({ error: 'Eintrag nicht gefunden' });
  db.prepare('DELETE FROM nutrition_logs WHERE id = ? AND user_id = ?').run(existing.id, user.id);
  const entries = listFor(user.id, existing.date);
  res.json({ date: existing.date, entries, totals: sumEntries(entries) });
});

export default r;
