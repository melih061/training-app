import { Router } from 'express';
import { db, tx } from '../db.js';
import { BadRequest } from '../../shared/validate.js';
import {
  AUTH_ENABLED, anyPasswordSet, checkRateLimit, clearAttempts, clearSessionCookie, createSession,
  destroySession, noteFailedAttempt, rateLimitKey, setSessionCookie, setUserPassword,
  userHasPassword, verifyPassword,
} from '../auth.js';
import { publicUser } from './users.js';

const r = Router();

const findByName = name =>
  db.prepare('SELECT * FROM users WHERE name = ? COLLATE NOCASE').get(name) ?? null;

r.get('/me', (req, res) => {
  if (!AUTH_ENABLED) {
    const first = db.prepare('SELECT * FROM users ORDER BY id LIMIT 1').get();
    return res.json({
      user: first ? publicUser(first) : null,
      setupRequired: false,
      profiles: [],
      authDisabled: true,
    });
  }
  const setupRequired = !anyPasswordSet();
  res.json({
    user: req.user ? publicUser(req.user) : null,
    setupRequired,
    profiles: setupRequired
      ? db.prepare('SELECT name FROM users ORDER BY id').all().map(u => u.name)
      : [],
  });
});

r.post('/setup', (req, res) => {
  if (!AUTH_ENABLED) return res.status(404).json({ error: 'Anmeldung ist deaktiviert' });
  if (anyPasswordSet()) {
    throw new BadRequest('Einrichtung ist bereits abgeschlossen');
  }
  const entries = req.body?.passwords;
  if (!entries || typeof entries !== 'object') throw new BadRequest('passwords fehlt');

  const users = db.prepare('SELECT * FROM users ORDER BY id').all();
  // Validate every profile password BEFORE writing any row so partial failures never lock accounts out
  for (const user of users) {
    const pw = entries[user.name];
    if (typeof pw !== 'string' || pw.length < 8) {
      throw new BadRequest(`Passwort für "${user.name}" braucht mindestens 8 Zeichen`);
    }
    if (pw.length > 200) throw new BadRequest(`Passwort für "${user.name}" ist zu lang`);
  }
  const applied = tx(() => {
    const list = [];
    for (const user of users) {
      setUserPassword(user.id, entries[user.name]);
      list.push(user.name);
    }
    return list;
  });
  res.json({ ok: true, profiles: applied });
});

r.post('/login', (req, res) => {
  if (!AUTH_ENABLED) return res.status(404).json({ error: 'Anmeldung ist deaktiviert' });
  const key = rateLimitKey(req);
  checkRateLimit(key);

  const rawName = String(req.body?.name ?? '').trim();
  const password = String(req.body?.password ?? '');
  if (!rawName || !password) throw new BadRequest('Name und Passwort angeben');

  const user = findByName(rawName);
  const fail = () => {
    noteFailedAttempt(key);
    const err = new BadRequest('Name oder Passwort stimmt nicht');
    err.status = 401;
    throw err;
  };
  if (!user || !userHasPassword(user)) fail();
  if (!verifyPassword(password, user.password_hash, user.password_salt)) fail();

  clearAttempts(key);
  setSessionCookie(req, res, createSession(user.id, req.headers['user-agent']));
  res.json({ user: publicUser(user) });
});

r.post('/logout', (req, res) => {
  destroySession(req.sessionToken);
  clearSessionCookie(req, res);
  res.json({ ok: true });
});

r.post('/password', (req, res) => {
  if (!AUTH_ENABLED) return res.status(404).json({ error: 'Anmeldung ist deaktiviert' });
  if (!req.user) return res.status(401).json({ error: 'Nicht angemeldet' });
  const key = rateLimitKey(req);
  checkRateLimit(key);
  const current = String(req.body?.currentPassword ?? '');
  const next = String(req.body?.newPassword ?? '');
  if (!verifyPassword(current, req.user.password_hash, req.user.password_salt)) {
    noteFailedAttempt(key);
    const err = new BadRequest('Aktuelles Passwort stimmt nicht');
    err.status = 401;
    throw err;
  }
  clearAttempts(key);
  setUserPassword(req.user.id, next);
  setSessionCookie(req, res, createSession(req.user.id, req.headers['user-agent']));
  res.json({ ok: true });
});

export default r;
export { publicUser, findByName };
