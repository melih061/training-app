import express from 'express';
import cors from 'cors';
import { existsSync } from 'node:fs';
import { networkInterfaces } from 'node:os';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { getDbInfo, seedIfEmpty } from './db.js';
import { BadRequest } from '../shared/validate.js';
import { AUTH_ENABLED, attachUser, requireAuth, requireOwnProfile, purgeExpiredSessions, anyPasswordSet } from './auth.js';
import authRouter from './routes/auth.js';
import usersRouter from './routes/users.js';
import stateRouter from './routes/state.js';
import planRouter from './routes/plan.js';
import logsRouter from './routes/logs.js';
import weightsRouter from './routes/weights.js';
import nutritionRouter from './routes/nutrition.js';
import habitsRouter from './routes/habits.js';
import sessionsRouter from './routes/sessions.js';
import statsRouter from './routes/stats.js';
import analyticsRouter from './routes/analytics.js';
import transferRouter from './routes/transfer.js';
import foodsRouter from './routes/foods.js';
import activitiesRouter from './routes/activities.js';
import coachRouter from './routes/coach.js';
import dailyRouter from './routes/daily.js';

const __dirname = dirname(fileURLToPath(import.meta.url));
const PORT = process.env.PORT || 3001;

seedIfEmpty();

const app = express();
/* Behind Fly/Railway/Render the TLS terminates at the proxy; without this the
   Secure cookie flag and the rate-limit client IP would both be wrong. */
app.set('trust proxy', 1);
app.disable('x-powered-by');

/* Same-origin by default; allow APP_DOMAIN and comma-separated CORS_ORIGIN when set. */
function parseAllowedOrigins() {
  const raw = [
    ...(process.env.CORS_ORIGIN ? process.env.CORS_ORIGIN.split(',') : []),
    ...(process.env.APP_DOMAIN ? [process.env.APP_DOMAIN] : []),
  ];
  const allowed = new Set();
  for (const item of raw) {
    const trimmed = item.trim().replace(/\/+$/, '');
    if (!trimmed) continue;
    if (/^https?:\/\//i.test(trimmed)) {
      try { allowed.add(new URL(trimmed).origin); } catch { /* ignore invalid */ }
    } else {
      allowed.add(`https://${trimmed}`);
    }
  }
  return [...allowed];
}

const allowedOrigins = parseAllowedOrigins();
if (allowedOrigins.length > 0) {
  app.use(cors({
    origin: (orig, cb) => cb(null, !orig || allowedOrigins.includes(orig)),
    credentials: true,
  }));
}
app.use(express.json({ limit: '10mb' }));
app.use(attachUser);

app.use('/api/auth', authRouter);

/* Authentication is not authorisation: every path carrying a profile id has to
   belong to the current session. This MUST be registered before any router
   that defines a /:id route — usersRouter owns PUT /:id/profile and
   DELETE /:id, and if it is mounted first those match and run before the
   ownership check ever executes.
   `/api/users` itself has no :id segment, so the list and create routes below
   are not caught here and do their own session check. */
app.use('/api/users/:id', requireAuth, requireOwnProfile);

app.use('/api/users', usersRouter);
app.use('/api', requireAuth, foodsRouter);
for (const router of [stateRouter, planRouter, logsRouter, weightsRouter, nutritionRouter, habitsRouter, sessionsRouter, statsRouter, analyticsRouter, transferRouter, activitiesRouter, coachRouter, dailyRouter]) {
  app.use('/api/users', requireAuth, router);
}

app.get('/api/health', (req, res) => res.json({
  ok: true,
  db: getDbInfo(),
  appDomain: process.env.APP_DOMAIN || null,
}));

/* unknown API paths must not fall through to the SPA fallback below */
app.use('/api', (req, res) => res.status(404).json({ error: 'Endpunkt nicht gefunden' }));

/* serve the built client in production (client/dist), SPA fallback for non-API GETs */
const dist = join(__dirname, '..', 'client', 'dist');
if (existsSync(dist)) {
  app.use(express.static(dist));
  app.use((req, res, next) => {
    if (req.method === 'GET' && !req.path.startsWith('/api')) {
      return res.sendFile(join(dist, 'index.html'));
    }
    next();
  });
}

app.use((err, req, res, next) => {
  // validate.js throws BadRequest with status 400; anything else is a real bug
  if (err?.type === 'entity.parse.failed') return res.status(400).json({ error: 'ungültiges JSON' });
  if (err?.type === 'entity.too.large') return res.status(413).json({ error: 'Datei zu groß (max. 10 MB)' });
  const status = err?.status ?? (err instanceof BadRequest ? 400 : 500);
  if (status >= 500) console.error(err);
  res.status(status).json({ error: status >= 500 ? 'Serverfehler' : err.message });
});

/* Bind on every interface so the phone can reach it over the LAN, and print
   the address to type in — the previous message only ever said localhost. */
function lanAddresses() {
  const out = [];
  for (const iface of Object.values(networkInterfaces())) {
    for (const net of iface ?? []) {
      if (net.family === 'IPv4' && !net.internal) out.push(net.address);
    }
  }
  return out;
}

purgeExpiredSessions();
setInterval(purgeExpiredSessions, 12 * 3600 * 1000).unref();

app.listen(PORT, '0.0.0.0', () => {
  console.log(`\n  Training läuft auf Port ${PORT}\n`);
  console.log(`  Auf diesem Rechner   http://localhost:${PORT}`);
  for (const ip of lanAddresses()) console.log(`  Im WLAN (Handy)      http://${ip}:${PORT}`);
  if (!existsSync(dist)) {
    console.log('\n  Hinweis: client/dist fehlt — erst "npm run build" ausführen,');
    console.log('  sonst liefert der Server nur die API aus.');
  }
  if (!AUTH_ENABLED) {
    console.log('\n  Anmeldung deaktiviert — direkter Zugriff auf alle Profile.');
  } else if (!anyPasswordSet()) {
    console.log('\n  Noch kein Passwort gesetzt — beim ersten Aufruf erscheint die Einrichtung.');
  }
  console.log('');
});
