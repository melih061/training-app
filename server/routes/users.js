import { Router } from 'express';
import { db, getUser, setPlan, setPlanDefaults, setWeek } from '../db.js';
import { PLAN_A_DAYS, PLAN_A_WEEK } from '../../shared/seed-data.js';
import { BadRequest, hexColor, macros as macrosOf, name as cleanName, num } from '../../shared/validate.js';
import { setUserPassword } from '../auth.js';

const r = Router();

const publicUser = u => ({
  id: u.id,
  name: u.name,
  color: u.color,
  subtitle: u.subtitle,
  startWeight: u.start_weight,
  goalWeight: u.goal_weight,
  macros: JSON.parse(u.macros || '{}'),
});

const DEFAULT_MACROS = { kcal: 2000, prot: 150, carb: 200, fat: 60 };

/* Only ever your own profile — the list used to expose every account. */
r.get('/', (req, res) => {
  if (!req.user) return res.status(401).json({ error: 'Nicht angemeldet' });
  res.json([publicUser(req.user)]);
});

/* Creating a profile is creating an account, so it needs its own password.
   Without one the profile would exist with no way to sign in to it. */
r.post('/', (req, res) => {
  if (!req.user) return res.status(401).json({ error: 'Nicht angemeldet' });
  const name = cleanName(req.body?.name);
  const color = hexColor(req.body?.color);
  const password = String(req.body?.password ?? '');
  if (password.length < 8) throw new BadRequest('Passwort muss mindestens 8 Zeichen haben');
  if (db.prepare('SELECT 1 FROM users WHERE name = ? COLLATE NOCASE').get(name)) {
    throw new BadRequest('Dieser Name ist schon vergeben');
  }
  const { lastInsertRowid: id } = db.prepare(
    'INSERT INTO users (name, color, subtitle, macros, created_at) VALUES (?, ?, ?, ?, ?)'
  ).run(name, color, 'Eigener Plan', JSON.stringify(DEFAULT_MACROS), Date.now());
  setUserPassword(id, password);
  // new profiles start from the proven template plan; fully editable afterwards
  setPlan(id, PLAN_A_DAYS);
  setPlanDefaults(id, PLAN_A_DAYS);
  setWeek(id, PLAN_A_WEEK);
  res.status(201).json(publicUser(getUser(id)));
});

/* Partial update: only the keys present in the body are touched. startWeight and
   goalWeight accept null explicitly so they can be cleared again. */
r.put('/:id/profile', (req, res) => {
  const user = getUser(req.params.id);
  if (!user) return res.status(404).json({ error: 'user nicht gefunden' });
  const body = req.body ?? {};

  const sets = [];
  const values = [];
  const set = (column, value) => { sets.push(`${column} = ?`); values.push(value); };

  if (body.name !== undefined) set('name', cleanName(body.name));
  if (body.color !== undefined) set('color', hexColor(body.color, user.color));
  if (body.subtitle !== undefined) set('subtitle', String(body.subtitle).trim().slice(0, 60));
  if (body.startWeight !== undefined) {
    set('start_weight', body.startWeight === null ? null
      : num(body.startWeight, { min: 30, max: 300, field: 'startWeight' }));
  }
  if (body.goalWeight !== undefined) {
    set('goal_weight', body.goalWeight === null ? null
      : num(body.goalWeight, { min: 30, max: 300, field: 'goalWeight' }));
  }
  if (body.macros !== undefined) set('macros', JSON.stringify(macrosOf(body.macros)));

  if (!sets.length) throw new BadRequest('keine Änderungen übergeben');
  values.push(user.id);
  db.prepare(`UPDATE users SET ${sets.join(', ')} WHERE id = ?`).run(...values);
  res.json(publicUser(getUser(user.id)));
});

/* Deletes the profile and everything hanging off it (ON DELETE CASCADE).
   The last remaining profile is protected — the app has no empty state. */
r.delete('/:id', (req, res) => {
  const user = getUser(req.params.id);
  if (!user) return res.status(404).json({ error: 'user nicht gefunden' });
  const { c } = db.prepare('SELECT COUNT(*) AS c FROM users').get();
  if (c <= 1) throw new BadRequest('Das letzte Profil kann nicht gelöscht werden');
  db.prepare('DELETE FROM users WHERE id = ?').run(user.id);
  res.json({ ok: true, deleted: user.id });
});

export default r;
export { publicUser };
