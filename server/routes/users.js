import { Router } from 'express';
import { db, getUser, setPlan, setPlanDefaults, setWeek, tx } from '../db.js';
import { PLAN_TEMPLATES } from '../../shared/seed-data.js';
import { BadRequest, hexColor, macros as macrosOf, name as cleanName, num, sanitizePrefs } from '../../shared/validate.js';
import { AUTH_ENABLED, setUserPassword } from '../auth.js';

const r = Router();

const safeParse = (s, fallback = {}) => {
  try { const v = JSON.parse(s || ''); return v && typeof v === 'object' ? v : fallback; }
  catch { return fallback; }
};

const publicUser = u => ({
  id: u.id,
  name: u.name,
  color: u.color,
  subtitle: u.subtitle,
  startWeight: u.start_weight,
  goalWeight: u.goal_weight,
  macros: safeParse(u.macros, {}),
  prefs: safeParse(u.prefs, {}),
});

const DEFAULT_MACROS = { kcal: 2200, prot: 165, carb: 240, fat: 65 };

r.get('/', (req, res) => {
  if (!AUTH_ENABLED) {
    return res.json(db.prepare('SELECT * FROM users ORDER BY id').all().map(publicUser));
  }
  if (!req.user) return res.status(401).json({ error: 'Nicht angemeldet' });
  res.json([publicUser(req.user)]);
});

r.post('/', (req, res) => {
  if (AUTH_ENABLED && !req.user) return res.status(401).json({ error: 'Nicht angemeldet' });
  const name = cleanName(req.body?.name);
  const color = hexColor(req.body?.color);
  const password = String(req.body?.password ?? '');
  if (AUTH_ENABLED && password.length < 8) throw new BadRequest('Passwort muss mindestens 8 Zeichen haben');
  if (password && password.length < 8) throw new BadRequest('Passwort muss mindestens 8 Zeichen haben');
  if (password.length > 200) throw new BadRequest('Passwort ist zu lang');
  if (db.prepare('SELECT 1 FROM users WHERE name = ? COLLATE NOCASE').get(name)) {
    throw new BadRequest('Dieser Name ist schon vergeben');
  }
  const tpl = PLAN_TEMPLATES.find(t => t.key === req.body?.template) ?? PLAN_TEMPLATES[0];

  const id = tx(() => {
    const { lastInsertRowid } = db.prepare(
      'INSERT INTO users (name, color, subtitle, macros, prefs, created_at) VALUES (?, ?, ?, ?, ?, ?)'
    ).run(name, color, tpl.subtitle, JSON.stringify(DEFAULT_MACROS), '{}', Date.now());
    if (AUTH_ENABLED || password.length >= 8) setUserPassword(lastInsertRowid, password);
    setPlan(lastInsertRowid, tpl.days);
    setPlanDefaults(lastInsertRowid, tpl.days);
    setWeek(lastInsertRowid, tpl.week);
    return lastInsertRowid;
  });
  res.status(201).json(publicUser(getUser(id)));
});

r.put('/:id/profile', (req, res) => {
  const user = getUser(req.params.id);
  if (!user) return res.status(404).json({ error: 'Profil nicht gefunden' });
  const body = req.body ?? {};

  const sets = [];
  const values = [];
  const set = (column, value) => { sets.push(`${column} = ?`); values.push(value); };

  if (body.name !== undefined) {
    const nextName = cleanName(body.name);
    if (db.prepare('SELECT 1 FROM users WHERE name = ? COLLATE NOCASE AND id != ?').get(nextName, user.id)) {
      throw new BadRequest('Dieser Name ist schon vergeben');
    }
    set('name', nextName);
  }
  if (body.color !== undefined) set('color', hexColor(body.color, user.color));
  if (body.subtitle !== undefined) set('subtitle', String(body.subtitle).trim().slice(0, 60));
  if (body.startWeight !== undefined) {
    set('start_weight', body.startWeight === null ? null
      : num(body.startWeight, { min: 30, max: 300, field: 'Startgewicht' }));
  }
  if (body.goalWeight !== undefined) {
    set('goal_weight', body.goalWeight === null ? null
      : num(body.goalWeight, { min: 30, max: 300, field: 'Zielgewicht' }));
  }
  if (body.macros !== undefined) {
    if (body.macros === null) throw new BadRequest('Makros dürfen nicht leer sein');
    set('macros', JSON.stringify(macrosOf(body.macros)));
  }
  if (body.prefs !== undefined) {
    const merged = sanitizePrefs(body.prefs, safeParse(user.prefs, {}));
    set('prefs', JSON.stringify(merged));
  }

  if (!sets.length) throw new BadRequest('keine Änderungen übergeben');
  values.push(user.id);
  db.prepare(`UPDATE users SET ${sets.join(', ')} WHERE id = ?`).run(...values);
  res.json(publicUser(getUser(user.id)));
});

r.delete('/:id', (req, res) => {
  const user = getUser(req.params.id);
  if (!user) return res.status(404).json({ error: 'Profil nicht gefunden' });
  const { c } = db.prepare('SELECT COUNT(*) AS c FROM users').get();
  if (c <= 1) throw new BadRequest('Das letzte Profil kann nicht gelöscht werden');
  db.prepare('DELETE FROM users WHERE id = ?').run(user.id);
  res.json({ ok: true, deleted: user.id });
});

export default r;
export { publicUser };
