import { DatabaseSync } from 'node:sqlite';
import { mkdirSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { SEED_USERS } from '../shared/seed-data.js';

const __dirname = dirname(fileURLToPath(import.meta.url));
/* DATA_DIR points at the mounted volume when deployed — the database must live
   outside the image, otherwise every redeploy would start from an empty file. */
const dataDir = process.env.DATA_DIR || join(__dirname, 'data');
mkdirSync(dataDir, { recursive: true });

export const db = new DatabaseSync(join(dataDir, 'training.db'));

db.exec(`
  PRAGMA journal_mode = WAL;
  PRAGMA foreign_keys = ON;

  CREATE TABLE IF NOT EXISTS users (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    name TEXT NOT NULL,
    color TEXT NOT NULL DEFAULT '#C8FF00',
    subtitle TEXT NOT NULL DEFAULT '',
    start_weight REAL,
    goal_weight REAL,
    macros TEXT NOT NULL DEFAULT '{}',
    created_at INTEGER NOT NULL
  );

  CREATE TABLE IF NOT EXISTS plans (
    user_id INTEGER PRIMARY KEY REFERENCES users(id) ON DELETE CASCADE,
    data TEXT NOT NULL
  );

  -- immutable copy of the plan as first assigned; powers "reset day to default"
  CREATE TABLE IF NOT EXISTS plan_defaults (
    user_id INTEGER PRIMARY KEY REFERENCES users(id) ON DELETE CASCADE,
    data TEXT NOT NULL
  );

  CREATE TABLE IF NOT EXISTS week_schedule (
    user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    dow INTEGER NOT NULL,
    day_id TEXT NOT NULL,
    PRIMARY KEY (user_id, dow)
  );

  CREATE TABLE IF NOT EXISTS set_logs (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    day_id TEXT NOT NULL,
    exercise_id TEXT NOT NULL,
    date TEXT NOT NULL,
    kg REAL NOT NULL DEFAULT 0,
    reps INTEGER NOT NULL DEFAULT 0,
    ts INTEGER NOT NULL
  );
  CREATE INDEX IF NOT EXISTS idx_set_logs_user_date ON set_logs(user_id, date);
  CREATE INDEX IF NOT EXISTS idx_set_logs_user_ex ON set_logs(user_id, day_id, exercise_id);

  CREATE TABLE IF NOT EXISTS exercise_notes (
    user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    day_id TEXT NOT NULL,
    exercise_id TEXT NOT NULL,
    note TEXT NOT NULL DEFAULT '',
    PRIMARY KEY (user_id, day_id, exercise_id)
  );

  CREATE TABLE IF NOT EXISTS weights (
    user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    date TEXT NOT NULL,
    kg REAL NOT NULL,
    PRIMARY KEY (user_id, date)
  );

  CREATE TABLE IF NOT EXISTS habits (
    user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    date TEXT NOT NULL,
    key TEXT NOT NULL,
    value INTEGER NOT NULL DEFAULT 0,
    PRIMARY KEY (user_id, date, key)
  );

  CREATE TABLE IF NOT EXISTS workout_sessions (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    date TEXT NOT NULL,
    day_id TEXT NOT NULL,
    sets INTEGER NOT NULL DEFAULT 0,
    planned INTEGER NOT NULL DEFAULT 0,
    completed INTEGER NOT NULL DEFAULT 0,
    volume REAL NOT NULL DEFAULT 0,
    minutes INTEGER NOT NULL DEFAULT 0,
    ts INTEGER NOT NULL
  );
  CREATE INDEX IF NOT EXISTS idx_sessions_user_date ON workout_sessions(user_id, date);

  /* Login sessions. Kept in the database rather than in memory so a restart
     or a redeploy does not sign everyone out, and so a session can be revoked. */
  CREATE TABLE IF NOT EXISTS auth_sessions (
    token TEXT PRIMARY KEY,
    user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    created_at INTEGER NOT NULL,
    expires_at INTEGER NOT NULL,
    user_agent TEXT NOT NULL DEFAULT ''
  );
  CREATE INDEX IF NOT EXISTS idx_auth_sessions_user ON auth_sessions(user_id);
`);

/* ── migrations ──────────────────────────────────────────────────────────
   CREATE TABLE IF NOT EXISTS never alters an existing table, so columns
   added after the first release are applied here. */
const userColumns = new Set(db.prepare('PRAGMA table_info(users)').all().map(c => c.name));
if (!userColumns.has('password_hash')) {
  db.exec('ALTER TABLE users ADD COLUMN password_hash TEXT');
  db.exec('ALTER TABLE users ADD COLUMN password_salt TEXT');
}
/* The name is the login identifier, so it has to be unique. Collated NOCASE so
   "melih" and "Melih" cannot both exist. */
db.exec('CREATE UNIQUE INDEX IF NOT EXISTS idx_users_name_unique ON users(name COLLATE NOCASE)');

/* ── helpers ── */

export const todayISO = () => new Date().toLocaleDateString('sv-SE'); // yyyy-mm-dd, local tz

export function getUser(id) {
  return db.prepare('SELECT * FROM users WHERE id = ?').get(id) ?? null;
}

export function getPlan(userId) {
  const row = db.prepare('SELECT data FROM plans WHERE user_id = ?').get(userId);
  return row ? JSON.parse(row.data) : [];
}

export function setPlan(userId, days) {
  db.prepare(`INSERT INTO plans (user_id, data) VALUES (?, ?)
              ON CONFLICT(user_id) DO UPDATE SET data = excluded.data`)
    .run(userId, JSON.stringify(days));
}

export function getPlanDefaults(userId) {
  const row = db.prepare('SELECT data FROM plan_defaults WHERE user_id = ?').get(userId);
  return row ? JSON.parse(row.data) : [];
}

export function setPlanDefaults(userId, days) {
  db.prepare(`INSERT INTO plan_defaults (user_id, data) VALUES (?, ?)
              ON CONFLICT(user_id) DO UPDATE SET data = excluded.data`)
    .run(userId, JSON.stringify(days));
}

export function getWeek(userId) {
  return db.prepare('SELECT dow, day_id AS id FROM week_schedule WHERE user_id = ? ORDER BY (dow + 6) % 7')
    .all(userId);
}

export function setWeek(userId, week) {
  const stmt = db.prepare(`INSERT INTO week_schedule (user_id, dow, day_id) VALUES (?, ?, ?)
                           ON CONFLICT(user_id, dow) DO UPDATE SET day_id = excluded.day_id`);
  for (const w of week) stmt.run(userId, w.dow, w.id);
}

/* logs grouped into the v18 client shape:
   { [dayId]: { [exId]: { note, history: [{date, ts, sets:[{kg,reps}]}] } } } */
export function getLogsGrouped(userId) {
  const rows = db.prepare(
    'SELECT day_id, exercise_id, date, kg, reps, ts FROM set_logs WHERE user_id = ? ORDER BY date DESC, ts ASC'
  ).all(userId);
  const notes = db.prepare('SELECT day_id, exercise_id, note FROM exercise_notes WHERE user_id = ?').all(userId);
  const out = {};
  for (const r of rows) {
    const day = (out[r.day_id] ??= {});
    const ex = (day[r.exercise_id] ??= { note: '', history: [] });
    let sess = ex.history.find(h => h.date === r.date);
    if (!sess) { sess = { date: r.date, ts: r.ts, sets: [] }; ex.history.push(sess); }
    sess.sets.push({ kg: r.kg, reps: r.reps });
    sess.ts = Math.max(sess.ts, r.ts);
  }
  for (const n of notes) {
    const day = (out[n.day_id] ??= {});
    (day[n.exercise_id] ??= { note: '', history: [] }).note = n.note;
  }
  return out;
}

/* streak: consecutive days (ending today or yesterday) with at least one logged set */
export function getStreak(userId) {
  const dates = db.prepare(
    'SELECT DISTINCT date FROM set_logs WHERE user_id = ? ORDER BY date DESC'
  ).all(userId).map(r => r.date);
  const total = dates.length;
  if (!total) return { count: 0, last: null, total: 0 };
  const dayMs = 86400000;
  const toDay = iso => Math.floor(new Date(iso + 'T12:00:00').getTime() / dayMs);
  const today = toDay(todayISO());
  let count = 0;
  let expected = today;
  if (dates[0] !== todayISO() && toDay(dates[0]) !== today - 1) {
    return { count: 0, last: dates[0], total };
  }
  expected = toDay(dates[0]);
  for (const d of dates) {
    if (toDay(d) === expected) { count++; expected--; }
    else break;
  }
  return { count, last: dates[0], total };
}

export function getPRs(userId) {
  const plan = getPlan(userId);
  const rows = db.prepare(`
    SELECT day_id, exercise_id, MAX(kg) AS kg FROM set_logs
    WHERE user_id = ? AND kg > 0 GROUP BY day_id, exercise_id
  `).all(userId);
  const prs = [];
  for (const r of rows) {
    const day = plan.find(d => d.id === r.day_id);
    const ex = day?.exercises.find(e => e.id === r.exercise_id);
    if (!ex) continue;
    const best = db.prepare(`
      SELECT date, reps FROM set_logs
      WHERE user_id = ? AND day_id = ? AND exercise_id = ? AND kg = ?
      ORDER BY ts ASC LIMIT 1
    `).get(userId, r.day_id, r.exercise_id, r.kg);
    prs.push({ name: ex.name, kg: r.kg, reps: best?.reps ?? 0, date: best?.date ?? '', color: day.color });
  }
  return prs.sort((a, b) => b.kg - a.kg);
}

export function getHabitsMap(userId, sinceISO) {
  const rows = db.prepare(
    'SELECT date, key, value FROM habits WHERE user_id = ? AND date >= ?'
  ).all(userId, sinceISO);
  const out = {};
  for (const r of rows) (out[r.date] ??= {})[r.key] = !!r.value;
  return out;
}

export function seedIfEmpty() {
  const { c } = db.prepare('SELECT COUNT(*) AS c FROM users').get();
  if (c > 0) return;
  const insert = db.prepare(
    'INSERT INTO users (name, color, subtitle, start_weight, goal_weight, macros, created_at) VALUES (?, ?, ?, ?, ?, ?, ?)'
  );
  for (const u of SEED_USERS) {
    const { lastInsertRowid: id } = insert.run(
      u.name, u.color, u.subtitle, u.startWeight, u.goalWeight, JSON.stringify(u.macros), Date.now()
    );
    setPlan(id, u.days);
    setPlanDefaults(id, u.days);
    setWeek(id, u.week);
  }
  console.log('Seeded users:', SEED_USERS.map(u => u.name).join(', '));
}
