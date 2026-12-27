/* Authentication: password hashing, sessions, rate limiting.
 *
 * Deliberately dependency-free — scrypt and randomBytes come from node:crypto,
 * so there is no third-party code in the security-critical path.
 *
 * Design notes:
 * - Passwords are per profile, not one shared secret. With a single shared
 *   password the name would be the only thing separating two accounts, so
 *   anyone who knew it could read any profile by typing a different name.
 * - Sessions live in SQLite, so a redeploy does not sign everyone out and a
 *   session can be revoked server-side.
 * - The session cookie is httpOnly (JavaScript cannot read it, so an injected
 *   script cannot steal it), SameSite=Lax and Secure whenever the request
 *   arrives over HTTPS.
 */
import { createHash, randomBytes, scryptSync, timingSafeEqual } from 'node:crypto';
import { db } from './db.js';
import { BadRequest } from '../shared/validate.js';

export const COOKIE = 'ta_session';
export const AUTH_ENABLED = process.env.AUTH === '1';
const SESSION_DAYS = 90;
const SCRYPT_KEYLEN = 64;
const SCRYPT_PARAMS = { N: 16384, r: 8, p: 1 };

/* ── passwords ─────────────────────────────────────────────────────────── */

export function hashPassword(password, salt = randomBytes(16).toString('hex')) {
  const hash = scryptSync(password, salt, SCRYPT_KEYLEN, SCRYPT_PARAMS).toString('hex');
  return { hash, salt };
}

/* Constant-time compare so response timing cannot reveal how much of the
   hash matched. */
export function verifyPassword(password, hash, salt) {
  if (!hash || !salt) return false;
  const attempt = scryptSync(password, salt, SCRYPT_KEYLEN, SCRYPT_PARAMS);
  const expected = Buffer.from(hash, 'hex');
  if (attempt.length !== expected.length) return false;
  return timingSafeEqual(attempt, expected);
}

export function setUserPassword(userId, password) {
  if (typeof password !== 'string' || password.length < 8) {
    throw new BadRequest('Passwort muss mindestens 8 Zeichen haben');
  }
  if (password.length > 200) throw new BadRequest('Passwort ist zu lang');
  const { hash, salt } = hashPassword(password);
  db.prepare('UPDATE users SET password_hash = ?, password_salt = ? WHERE id = ?')
    .run(hash, salt, userId);
  // changing the password invalidates every existing session for that user
  db.prepare('DELETE FROM auth_sessions WHERE user_id = ?').run(userId);
}

export const userHasPassword = user => !!(user?.password_hash && user?.password_salt);

export function anyPasswordSet() {
  const { c } = db.prepare('SELECT COUNT(*) AS c FROM users WHERE password_hash IS NOT NULL').get();
  return c > 0;
}

/* ── sessions ──────────────────────────────────────────────────────────── */

export function createSession(userId, userAgent = '') {
  const token = randomBytes(32).toString('base64url');
  const now = Date.now();
  db.prepare(
    'INSERT INTO auth_sessions (token, user_id, created_at, expires_at, user_agent) VALUES (?, ?, ?, ?, ?)'
  ).run(token, userId, now, now + SESSION_DAYS * 86400000, String(userAgent).slice(0, 200));
  return token;
}

export function readSession(token) {
  if (!token) return null;
  const row = db.prepare('SELECT * FROM auth_sessions WHERE token = ?').get(token);
  if (!row) return null;
  if (row.expires_at < Date.now()) {
    db.prepare('DELETE FROM auth_sessions WHERE token = ?').run(token);
    return null;
  }
  return row;
}

export const destroySession = token => {
  if (token) db.prepare('DELETE FROM auth_sessions WHERE token = ?').run(token);
};

export const purgeExpiredSessions = () =>
  db.prepare('DELETE FROM auth_sessions WHERE expires_at < ?').run(Date.now()).changes;

/* ── cookies ───────────────────────────────────────────────────────────── */

export function readCookie(req, name) {
  const header = req.headers.cookie;
  if (!header) return null;
  for (const part of header.split(';')) {
    const eq = part.indexOf('=');
    if (eq < 0) continue;
    if (part.slice(0, eq).trim() === name) {
      try { return decodeURIComponent(part.slice(eq + 1).trim()); }
      catch { return null; }
    }
  }
  return null;
}

/* Secure is set whenever the request arrived over TLS — behind Fly/Railway that
   is signalled by x-forwarded-proto, which is why trust proxy is enabled. */
const isSecure = req => req.secure || req.headers['x-forwarded-proto'] === 'https';

export function setSessionCookie(req, res, token) {
  res.cookie(COOKIE, token, {
    httpOnly: true,
    sameSite: 'lax',
    secure: isSecure(req),
    maxAge: SESSION_DAYS * 86400000,
    path: '/',
  });
}

export function clearSessionCookie(req, res) {
  res.clearCookie(COOKIE, { httpOnly: true, sameSite: 'lax', secure: isSecure(req), path: '/' });
}

/* ── rate limiting ─────────────────────────────────────────────────────── */

/* In-memory sliding window. A single small server does not need anything
   shared, and it makes password guessing impractical without a dependency. */
const attempts = new Map();
const WINDOW_MS = 15 * 60 * 1000;
const MAX_ATTEMPTS = 10;

export function rateLimitKey(req) {
  // Rely on Express req.ip (respects trust proxy: 1 without letting clients spoof X-Forwarded-For)
  return req.ip || req.socket?.remoteAddress || 'unknown';
}

export function checkRateLimit(key) {
  const now = Date.now();
  if (attempts.size > 500) {
    for (const [k, list] of attempts) {
      const kept = list.filter(t => now - t < WINDOW_MS);
      if (kept.length) attempts.set(k, kept);
      else attempts.delete(k);
    }
  }
  const hits = (attempts.get(key) || []).filter(t => now - t < WINDOW_MS);
  if (hits.length) attempts.set(key, hits);
  else attempts.delete(key);
  if (hits.length >= MAX_ATTEMPTS) {
    const retryMin = Math.ceil((WINDOW_MS - (now - hits[0])) / 60000);
    const err = new BadRequest(`Zu viele Fehlversuche. Bitte in ${retryMin} Minuten erneut versuchen.`);
    err.status = 429;
    throw err;
  }
}

export const noteFailedAttempt = key => {
  const hits = attempts.get(key) || [];
  hits.push(Date.now());
  attempts.set(key, hits);
};

export const clearAttempts = key => attempts.delete(key);

/* ── API bearer tokens (for Hermes agents & Shortcuts) ─────────────────── */

export const hashApiToken = raw =>
  createHash('sha256').update(String(raw || '')).digest('hex');

export function readBearerToken(req) {
  const h = req.headers.authorization;
  if (!h || typeof h !== 'string') return null;
  const m = h.match(/^Bearer\s+([^\s]+)$/i);
  return m ? m[1].trim() : null;
}

export function createApiToken(userId, label = 'Hermes Agent', scopes = ['read:all', 'write:proposals', 'write:nutrition']) {
  const cleanLabel = String(label || 'Hermes Agent').trim().slice(0, 60) || 'Hermes Agent';
  const scopeStr = (Array.isArray(scopes) ? scopes : String(scopes || '').split(','))
    .map(s => String(s).trim())
    .filter(Boolean)
    .slice(0, 10)
    .join(',') || 'read:all,write:proposals';
  const raw = `ta_${randomBytes(24).toString('base64url')}`;
  const prefix = raw.slice(0, 10);
  const hash = hashApiToken(raw);
  const now = Date.now();
  const { lastInsertRowid } = db.prepare(
    'INSERT INTO api_tokens (user_id, name, token_hash, prefix, scopes, created_at) VALUES (?, ?, ?, ?, ?, ?)'
  ).run(userId, cleanLabel, hash, prefix, scopeStr, now);
  return {
    id: Number(lastInsertRowid),
    name: cleanLabel,
    prefix,
    scopes: scopeStr.split(','),
    createdAt: now,
    token: raw, // returned once on creation only
  };
}

export function listApiTokens(userId) {
  return db.prepare(
    'SELECT id, name, prefix, scopes, created_at AS createdAt, last_used_at AS lastUsedAt, revoked_at AS revokedAt FROM api_tokens WHERE user_id = ? AND revoked_at IS NULL ORDER BY id DESC'
  ).all(userId).map(t => ({ ...t, scopes: String(t.scopes || '').split(',').filter(Boolean) }));
}

export function revokeApiToken(userId, tokenId) {
  const res = db.prepare(
    'UPDATE api_tokens SET revoked_at = ? WHERE id = ? AND user_id = ? AND revoked_at IS NULL'
  ).run(Date.now(), tokenId, userId);
  return res.changes > 0;
}

/* ── middleware ────────────────────────────────────────────────────────── */

export function attachUser(req, res, next) {
  const session = readSession(readCookie(req, COOKIE));
  if (session) {
    const user = db.prepare('SELECT * FROM users WHERE id = ?').get(session.user_id);
    if (user) { req.user = user; req.sessionToken = session.token; return next(); }
  }
  const bearer = readBearerToken(req);
  if (bearer && bearer.startsWith('ta_')) {
    const hash = hashApiToken(bearer);
    const tok = db.prepare(
      'SELECT * FROM api_tokens WHERE token_hash = ? AND revoked_at IS NULL'
    ).get(hash);
    if (tok) {
      const user = db.prepare('SELECT * FROM users WHERE id = ?').get(tok.user_id);
      if (user) {
        req.user = user;
        req.apiToken = tok;
        req.tokenScopes = String(tok.scopes || '').split(',').filter(Boolean);
        db.prepare('UPDATE api_tokens SET last_used_at = ? WHERE id = ?').run(Date.now(), tok.id);
      }
    }
  }
  next();
}

export function requireAuth(req, res, next) {
  if (!AUTH_ENABLED) return next();
  if (!req.user) return res.status(401).json({ error: 'Nicht angemeldet' });
  next();
}

/* Authentication is not authorisation: a valid session for one profile must
   not be able to read another. Every /users/:id route runs through this. */
export function requireOwnProfile(req, res, next) {
  if (!AUTH_ENABLED) return next();
  if (!req.user) return res.status(401).json({ error: 'Nicht angemeldet' });
  if (String(req.user.id) !== String(req.params.id)) {
    return res.status(403).json({ error: 'Kein Zugriff auf dieses Profil' });
  }
  next();
}
