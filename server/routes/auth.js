import { Router } from 'express';
import { db } from '../db.js';
import { BadRequest } from '../../shared/validate.js';
import {
  anyPasswordSet, checkRateLimit, clearAttempts, clearSessionCookie, createSession,
  destroySession, noteFailedAttempt, rateLimitKey, setSessionCookie, setUserPassword,
  userHasPassword, verifyPassword,
} from '../auth.js';

const r = Router();

const publicUser = u => ({
  id: u.id, name: u.name, color: u.color, subtitle: u.subtitle,
  startWeight: u.start_weight, goalWeight: u.goal_weight,
  macros: JSON.parse(u.macros || '{}'),
});

const findByName = name =>
  db.prepare('SELECT * FROM users WHERE name = ? COLLATE NOCASE').get(name) ?? null;

/* Who am I? The client calls this on boot to decide between the login screen
   and the app. Also reports whether first-run setup is still pending. */
r.get('/me', (req, res) => {
  const setupRequired = !anyPasswordSet();
  res.json({
    user: req.user ? publicUser(req.user) : null,
    setupRequired,
    /* Profile names are returned ONLY while the deployment is unclaimed — the
       setup form needs them. Once a password exists this is empty, so the
       login screen never reveals which accounts exist. */
    profiles: setupRequired
      ? db.prepare('SELECT name FROM users ORDER BY id').all().map(u => u.name)
      : [],
  });
});

/* First run only: before any password exists the deployment is unclaimed, so
   this endpoint sets the initial passwords. It stops working the moment the
   first password is stored, which closes the window permanently. */
r.post('/setup', (req, res) => {
  if (anyPasswordSet()) {
    throw new BadRequest('Einrichtung ist bereits abgeschlossen');
  }
  const entries = req.body?.passwords;
  if (!entries || typeof entries !== 'object') throw new BadRequest('passwords fehlt');

  const users = db.prepare('SELECT * FROM users ORDER BY id').all();
  const applied = [];
  for (const user of users) {
    const pw = entries[user.name];
    if (typeof pw !== 'string' || !pw) throw new BadRequest(`Passwort für "${user.name}" fehlt`);
    setUserPassword(user.id, pw);
    applied.push(user.name);
  }
  res.json({ ok: true, profiles: applied });
});

r.post('/login', (req, res) => {
  const key = rateLimitKey(req);
  checkRateLimit(key);

  const rawName = String(req.body?.name ?? '').trim();
  const password = String(req.body?.password ?? '');
  if (!rawName || !password) throw new BadRequest('Name und Passwort angeben');

  const user = findByName(rawName);
  /* One message for "no such name" and "wrong password" — a different one for
     each would let an attacker enumerate which profiles exist. */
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

/* Changing a password requires the current one, so a borrowed unlocked phone
   cannot be used to lock the owner out. */
r.post('/password', (req, res) => {
  if (!req.user) return res.status(401).json({ error: 'Nicht angemeldet' });
  const current = String(req.body?.currentPassword ?? '');
  const next = String(req.body?.newPassword ?? '');
  if (!verifyPassword(current, req.user.password_hash, req.user.password_salt)) {
    const err = new BadRequest('Aktuelles Passwort stimmt nicht');
    err.status = 401;
    throw err;
  }
  setUserPassword(req.user.id, next);
  // setUserPassword drops all sessions, so issue a fresh one for this device
  setSessionCookie(req, res, createSession(req.user.id, req.headers['user-agent']));
  res.json({ ok: true });
});

export default r;
export { publicUser, findByName };
