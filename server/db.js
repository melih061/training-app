import { DatabaseSync } from 'node:sqlite';
import { randomBytes } from 'node:crypto';
import { mkdirSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { SEED_USERS } from '../shared/seed-data.js';
import { SEED_FOODS } from '../shared/foods-seed.js';
import { computePRs, computeStreak, groupLogs, habitsMap } from '../shared/report.js';

const __dirname = dirname(fileURLToPath(import.meta.url));
const dataDir = process.env.DATA_DIR || join(__dirname, 'data');
mkdirSync(dataDir, { recursive: true });

export const db = new DatabaseSync(join(dataDir, 'training.db'));

db.exec(`
  PRAGMA journal_mode = WAL;
  PRAGMA busy_timeout = 5000;
  PRAGMA foreign_keys = ON;

  CREATE TABLE IF NOT EXISTS users (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    name TEXT NOT NULL,
    color TEXT NOT NULL DEFAULT '#34D399',
    subtitle TEXT NOT NULL DEFAULT '',
    start_weight REAL,
    goal_weight REAL,
    macros TEXT NOT NULL DEFAULT '{}',
    prefs TEXT NOT NULL DEFAULT '{}',
    created_at INTEGER NOT NULL
  );

  CREATE TABLE IF NOT EXISTS plans (
    user_id INTEGER PRIMARY KEY REFERENCES users(id) ON DELETE CASCADE,
    data TEXT NOT NULL
  );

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
    set_type TEXT NOT NULL DEFAULT 'working',
    rir INTEGER,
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

  CREATE TABLE IF NOT EXISTS measurements (
    user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    date TEXT NOT NULL,
    waist_cm REAL NOT NULL,
    PRIMARY KEY (user_id, date)
  );

  CREATE TABLE IF NOT EXISTS nutrition_logs (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    date TEXT NOT NULL,
    meal_key TEXT NOT NULL DEFAULT 'quick',
    label TEXT NOT NULL DEFAULT '',
    kcal INTEGER NOT NULL DEFAULT 0,
    prot INTEGER NOT NULL DEFAULT 0,
    carb INTEGER NOT NULL DEFAULT 0,
    fat INTEGER NOT NULL DEFAULT 0,
    ts INTEGER NOT NULL
  );
  CREATE INDEX IF NOT EXISTS idx_nutrition_user_date ON nutrition_logs(user_id, date);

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
  CREATE INDEX IF NOT EXISTS idx_sessions_user_ts ON workout_sessions(user_id, ts DESC);

  CREATE TABLE IF NOT EXISTS auth_sessions (
    token TEXT PRIMARY KEY,
    user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    created_at INTEGER NOT NULL,
    expires_at INTEGER NOT NULL,
    user_agent TEXT NOT NULL DEFAULT ''
  );
  CREATE INDEX IF NOT EXISTS idx_auth_sessions_user ON auth_sessions(user_id);
  CREATE INDEX IF NOT EXISTS idx_auth_sessions_exp ON auth_sessions(expires_at);

  CREATE TABLE IF NOT EXISTS foods (
    id TEXT PRIMARY KEY,
    user_id INTEGER REFERENCES users(id) ON DELETE CASCADE,
    barcode TEXT,
    name TEXT NOT NULL,
    brand TEXT NOT NULL DEFAULT '',
    category TEXT NOT NULL DEFAULT 'Basis',
    source TEXT NOT NULL DEFAULT 'bls',
    aliases TEXT NOT NULL DEFAULT '',
    kcal REAL NOT NULL DEFAULT 0,
    prot REAL NOT NULL DEFAULT 0,
    carb REAL NOT NULL DEFAULT 0,
    fat REAL NOT NULL DEFAULT 0,
    default_g INTEGER NOT NULL DEFAULT 100,
    state TEXT NOT NULL DEFAULT 'fertig',
    ts INTEGER NOT NULL
  );
  CREATE INDEX IF NOT EXISTS idx_foods_barcode ON foods(barcode);
  CREATE INDEX IF NOT EXISTS idx_foods_name ON foods(name);

  CREATE TABLE IF NOT EXISTS gps_activities (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    date TEXT NOT NULL,
    type TEXT NOT NULL DEFAULT 'run',
    title TEXT NOT NULL DEFAULT 'Lauf',
    distance_m REAL NOT NULL DEFAULT 0,
    duration_s INTEGER NOT NULL DEFAULT 0,
    avg_pace_s REAL,
    elev_gain_m REAL NOT NULL DEFAULT 0,
    kcal INTEGER NOT NULL DEFAULT 0,
    points_json TEXT NOT NULL DEFAULT '[]',
    splits_json TEXT NOT NULL DEFAULT '[]',
    ts INTEGER NOT NULL
  );
  CREATE INDEX IF NOT EXISTS idx_gps_user_date ON gps_activities(user_id, date);

  CREATE TABLE IF NOT EXISTS api_tokens (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    name TEXT NOT NULL,
    token_hash TEXT NOT NULL UNIQUE,
    prefix TEXT NOT NULL,
    scopes TEXT NOT NULL DEFAULT 'read:all,write:proposals',
    created_at INTEGER NOT NULL,
    last_used_at INTEGER,
    revoked_at INTEGER
  );
  CREATE INDEX IF NOT EXISTS idx_api_tokens_user ON api_tokens(user_id);

  CREATE TABLE IF NOT EXISTS coach_proposals (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    source TEXT NOT NULL DEFAULT 'hermes',
    kind TEXT NOT NULL,
    title TEXT NOT NULL,
    rationale TEXT NOT NULL DEFAULT '',
    payload_json TEXT NOT NULL DEFAULT '{}',
    status TEXT NOT NULL DEFAULT 'pending',
    created_at INTEGER NOT NULL,
    resolved_at INTEGER
  );
  CREATE INDEX IF NOT EXISTS idx_proposals_user_status ON coach_proposals(user_id, status);

  CREATE TABLE IF NOT EXISTS saved_routes (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    name TEXT NOT NULL,
    distance_m REAL NOT NULL DEFAULT 0,
    points_json TEXT NOT NULL DEFAULT '[]',
    ts INTEGER NOT NULL
  );
  CREATE INDEX IF NOT EXISTS idx_saved_routes_user ON saved_routes(user_id);

  CREATE TABLE IF NOT EXISTS shoes (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    name TEXT NOT NULL,
    brand TEXT NOT NULL DEFAULT '',
    max_km REAL NOT NULL DEFAULT 600,
    initial_km REAL NOT NULL DEFAULT 0,
    is_default INTEGER NOT NULL DEFAULT 0,
    retired INTEGER NOT NULL DEFAULT 0,
    ts INTEGER NOT NULL
  );
  CREATE INDEX IF NOT EXISTS idx_shoes_user ON shoes(user_id);
`);

/* ── backward-compatible schema migrations ── */
const userColumns = new Set(db.prepare('PRAGMA table_info(users)').all().map(c => c.name));
if (!userColumns.has('password_hash')) {
  db.exec('ALTER TABLE users ADD COLUMN password_hash TEXT');
  db.exec('ALTER TABLE users ADD COLUMN password_salt TEXT');
}
if (!userColumns.has('prefs')) {
  db.exec("ALTER TABLE users ADD COLUMN prefs TEXT NOT NULL DEFAULT '{}'");
}
db.exec('CREATE UNIQUE INDEX IF NOT EXISTS idx_users_name_unique ON users(name COLLATE NOCASE)');

const logColumns = new Set(db.prepare('PRAGMA table_info(set_logs)').all().map(c => c.name));
if (!logColumns.has('set_type')) {
  db.exec("ALTER TABLE set_logs ADD COLUMN set_type TEXT NOT NULL DEFAULT 'working'");
}
if (!logColumns.has('rir')) {
  db.exec('ALTER TABLE set_logs ADD COLUMN rir INTEGER');
}

const nutColumns = new Set(db.prepare('PRAGMA table_info(nutrition_logs)').all().map(c => c.name));
if (!nutColumns.has('grams')) {
  db.exec('ALTER TABLE nutrition_logs ADD COLUMN grams INTEGER');
}
if (!nutColumns.has('source')) {
  db.exec("ALTER TABLE nutrition_logs ADD COLUMN source TEXT NOT NULL DEFAULT 'quick'");
}
if (!nutColumns.has('food_id')) {
  db.exec('ALTER TABLE nutrition_logs ADD COLUMN food_id TEXT');
}

const gpsColumns = new Set(db.prepare('PRAGMA table_info(gps_activities)').all().map(c => c.name));
if (!gpsColumns.has('shoe_id')) {
  db.exec('ALTER TABLE gps_activities ADD COLUMN shoe_id INTEGER');
}
if (!gpsColumns.has('notes')) {
  db.exec("ALTER TABLE gps_activities ADD COLUMN notes TEXT NOT NULL DEFAULT ''");
}
if (!gpsColumns.has('rpe')) {
  db.exec('ALTER TABLE gps_activities ADD COLUMN rpe INTEGER');
}
if (!gpsColumns.has('workout_type')) {
  db.exec("ALTER TABLE gps_activities ADD COLUMN workout_type TEXT NOT NULL DEFAULT 'locker'");
}

/* ── versioned schema migrations ── */
db.exec(`
  CREATE TABLE IF NOT EXISTS schema_migrations (
    version INTEGER PRIMARY KEY,
    name TEXT NOT NULL,
    applied_at INTEGER NOT NULL
  );
`);

const MIGRATIONS = [
  {
    version: 1,
    name: 'initial_core',
    up: () => {},
  },
  {
    version: 2,
    name: 'daily_checkins_feedback_saved_meals',
    up: () => {
      db.exec(`
        CREATE TABLE IF NOT EXISTS daily_checkins (
          user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
          date TEXT NOT NULL,
          water_ml INTEGER NOT NULL DEFAULT 0,
          sleep_h REAL,
          energy INTEGER,
          soreness INTEGER,
          updated_at INTEGER NOT NULL,
          PRIMARY KEY (user_id, date)
        );
        CREATE INDEX IF NOT EXISTS idx_daily_checkins_user_date ON daily_checkins(user_id, date);

        CREATE TABLE IF NOT EXISTS workout_feedback (
          user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
          date TEXT NOT NULL,
          day_id TEXT NOT NULL,
          pump TEXT,
          fatigue TEXT,
          updated_at INTEGER NOT NULL,
          PRIMARY KEY (user_id, date, day_id)
        );
        CREATE INDEX IF NOT EXISTS idx_workout_feedback_user_date ON workout_feedback(user_id, date);

        CREATE TABLE IF NOT EXISTS saved_meals (
          id TEXT PRIMARY KEY,
          user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
          name TEXT NOT NULL,
          meal_key TEXT NOT NULL DEFAULT 'snack',
          kcal INTEGER NOT NULL DEFAULT 0,
          prot INTEGER NOT NULL DEFAULT 0,
          carb INTEGER NOT NULL DEFAULT 0,
          fat INTEGER NOT NULL DEFAULT 0,
          grams INTEGER,
          created_at INTEGER NOT NULL
        );
        CREATE INDEX IF NOT EXISTS idx_saved_meals_user ON saved_meals(user_id);
      `);
    },
  },
  {
    version: 3,
    name: 'kelly_chat_messages',
    up: () => {
      db.exec(`
        CREATE TABLE IF NOT EXISTS kelly_messages (
          id INTEGER PRIMARY KEY AUTOINCREMENT,
          user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
          role TEXT NOT NULL,
          content TEXT NOT NULL,
          source TEXT NOT NULL DEFAULT 'local',
          actions_json TEXT NOT NULL DEFAULT '[]',
          matched_docs_json TEXT NOT NULL DEFAULT '[]',
          created_at INTEGER NOT NULL
        );
        CREATE INDEX IF NOT EXISTS idx_kelly_messages_user_ts ON kelly_messages(user_id, created_at ASC, id ASC);
      `);
    },
  },
];

export function runMigrations() {
  const applied = new Set(db.prepare('SELECT version FROM schema_migrations').all().map(r => r.version));
  const record = db.prepare('INSERT INTO schema_migrations (version, name, applied_at) VALUES (?, ?, ?)');
  for (const m of MIGRATIONS) {
    if (applied.has(m.version)) continue;
    tx(() => {
      m.up();
      record.run(m.version, m.name, Date.now());
    });
  }
}

runMigrations();

export function getDbInfo() {
  const row = db.prepare('SELECT MAX(version) AS v FROM schema_migrations').get();
  const tableRows = db.prepare(
    "SELECT name FROM sqlite_master WHERE type = 'table' AND name NOT LIKE 'sqlite_%' ORDER BY name ASC"
  ).all();
  const tableNames = tableRows.map(r => r.name);
  return {
    engine: 'sqlite',
    file: 'training.db',
    schemaVersion: Number(row?.v) || 0,
    tables: tableNames.length,
    tableNames,
  };
}

/* idempotent seed for curated German BLS food staples */
export function seedFoodsIfNeeded() {
  const stmt = db.prepare(`
    INSERT INTO foods (id, user_id, barcode, name, brand, category, source, aliases, kcal, prot, carb, fat, default_g, state, ts)
    VALUES (?, NULL, NULL, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    ON CONFLICT(id) DO NOTHING
  `);
  const now = Date.now();
  for (const f of SEED_FOODS) {
    stmt.run(
      f.id, f.name, f.brand || 'BLS', f.category || 'Basis', f.source || 'bls',
      f.aliases || '', f.kcal, f.prot, f.carb, f.fat, f.defaultG || 100, f.state || 'fertig', now
    );
  }
}

/* ── transaction helper ── */
export function tx(fn) {
  db.exec('BEGIN IMMEDIATE');
  try {
    const res = fn();
    db.exec('COMMIT');
    return res;
  } catch (err) {
    try { db.exec('ROLLBACK'); } catch { /* already rolled back */ }
    throw err;
  }
}

/* ── helpers ── */

export const todayISO = () => new Date().toLocaleDateString('sv-SE');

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

export function getSetLogs(userId) {
  return db.prepare(
    'SELECT id, day_id, exercise_id, date, kg, reps, set_type, rir, ts FROM set_logs WHERE user_id = ? ORDER BY date ASC, ts ASC, id ASC'
  ).all(userId);
}

export function getLogsGrouped(userId) {
  const rows = getSetLogs(userId);
  const notes = db.prepare('SELECT day_id, exercise_id, note FROM exercise_notes WHERE user_id = ?').all(userId);
  return groupLogs(rows, notes);
}

export function getStreak(userId) {
  return computeStreak(getSetLogs(userId), todayISO(), getWeek(userId));
}

export function getPRs(userId) {
  return computePRs(getPlan(userId), getSetLogs(userId));
}

export function getHabitsMap(userId, sinceISO, untilISO = '9999-12-31') {
  const rows = db.prepare(
    'SELECT date, key, value FROM habits WHERE user_id = ? AND date >= ? AND date <= ?'
  ).all(userId, sinceISO, untilISO);
  return habitsMap(rows, sinceISO, untilISO);
}

/* ── daily check-ins ── */

export function getDailyCheckin(userId, date) {
  const row = db.prepare(
    'SELECT date, water_ml AS waterMl, sleep_h AS sleepH, energy, soreness FROM daily_checkins WHERE user_id = ? AND date = ?'
  ).get(userId, date);
  if (!row) {
    return { date, waterMl: 0, sleepH: null, energy: null, soreness: null };
  }
  return {
    date: row.date,
    waterMl: Number(row.waterMl) || 0,
    sleepH: row.sleepH === null || row.sleepH === undefined ? null : Number(row.sleepH),
    energy: row.energy === null || row.energy === undefined ? null : Number(row.energy),
    soreness: row.soreness === null || row.soreness === undefined ? null : Number(row.soreness),
  };
}

export function upsertDailyCheckin(userId, date, patch = {}) {
  const existing = getDailyCheckin(userId, date);
  const next = {
    waterMl: patch.waterMl !== undefined ? patch.waterMl : existing.waterMl,
    sleepH: patch.sleepH !== undefined ? patch.sleepH : existing.sleepH,
    energy: patch.energy !== undefined ? patch.energy : existing.energy,
    soreness: patch.soreness !== undefined ? patch.soreness : existing.soreness,
  };
  const now = Date.now();
  db.prepare(`
    INSERT INTO daily_checkins (user_id, date, water_ml, sleep_h, energy, soreness, updated_at)
    VALUES (?, ?, ?, ?, ?, ?, ?)
    ON CONFLICT(user_id, date) DO UPDATE SET
      water_ml = excluded.water_ml,
      sleep_h = excluded.sleep_h,
      energy = excluded.energy,
      soreness = excluded.soreness,
      updated_at = excluded.updated_at
  `).run(userId, date, next.waterMl, next.sleepH, next.energy, next.soreness, now);
  return { date, ...next };
}

/* ── workout feedback ── */

export function getWorkoutFeedback(userId, date, dayId) {
  const row = db.prepare(
    'SELECT date, day_id AS dayId, pump, fatigue FROM workout_feedback WHERE user_id = ? AND date = ? AND day_id = ?'
  ).get(userId, date, dayId);
  if (!row) {
    return { date, dayId, pump: null, fatigue: null };
  }
  return {
    date: row.date,
    dayId: row.dayId,
    pump: row.pump ?? null,
    fatigue: row.fatigue ?? null,
  };
}

export function getRecentWorkoutFeedback(userId, limit = 30) {
  const safeLimit = Math.max(1, Math.min(200, Math.round(Number(limit) || 30)));
  return db.prepare(
    'SELECT date, day_id AS dayId, pump, fatigue, updated_at AS updatedAt FROM workout_feedback WHERE user_id = ? ORDER BY date DESC, updated_at DESC LIMIT ?'
  ).all(userId, safeLimit).map(row => ({
    date: row.date,
    dayId: row.dayId,
    pump: row.pump ?? null,
    fatigue: row.fatigue ?? null,
    updatedAt: Number(row.updatedAt) || 0,
  }));
}

export function upsertWorkoutFeedback(userId, date, dayId, patch = {}) {
  const existing = getWorkoutFeedback(userId, date, dayId);
  const next = {
    pump: patch.pump !== undefined ? patch.pump : existing.pump,
    fatigue: patch.fatigue !== undefined ? patch.fatigue : existing.fatigue,
  };
  const now = Date.now();
  db.prepare(`
    INSERT INTO workout_feedback (user_id, date, day_id, pump, fatigue, updated_at)
    VALUES (?, ?, ?, ?, ?, ?)
    ON CONFLICT(user_id, date, day_id) DO UPDATE SET
      pump = excluded.pump,
      fatigue = excluded.fatigue,
      updated_at = excluded.updated_at
  `).run(userId, date, dayId, next.pump, next.fatigue, now);
  return { date, dayId, ...next };
}

/* ── saved meals ── */

export function listSavedMeals(userId) {
  return db.prepare(
    'SELECT id, name, meal_key AS mealKey, kcal, prot, carb, fat, grams, created_at AS createdAt FROM saved_meals WHERE user_id = ? ORDER BY created_at DESC, rowid DESC'
  ).all(userId).map(row => ({
    id: row.id,
    name: row.name,
    mealKey: row.mealKey,
    kcal: Number(row.kcal) || 0,
    prot: Number(row.prot) || 0,
    carb: Number(row.carb) || 0,
    fat: Number(row.fat) || 0,
    grams: row.grams === null || row.grams === undefined ? null : Number(row.grams),
    createdAt: Number(row.createdAt) || 0,
  }));
}

export function upsertSavedMeal(userId, meal) {
  const uid = Number(userId);
  let id = meal.id ? String(meal.id).trim() : `sm_${randomBytes(8).toString('hex')}`;
  const existing = db.prepare('SELECT user_id, created_at AS createdAt FROM saved_meals WHERE id = ?').get(id);
  if (existing && Number(existing.user_id) !== uid) {
    id = `u${uid}_${id}`.slice(0, 60);
    const scopedExisting = db.prepare('SELECT user_id, created_at AS createdAt FROM saved_meals WHERE id = ?').get(id);
    if (scopedExisting && Number(scopedExisting.user_id) !== uid) {
      id = `sm_${randomBytes(8).toString('hex')}`;
    }
  }
  const ownExisting = db.prepare('SELECT created_at AS createdAt FROM saved_meals WHERE id = ? AND user_id = ?').get(id, uid);
  const createdAt = ownExisting
    ? Number(ownExisting.createdAt)
    : (Number.isFinite(Number(meal.createdAt)) && Number(meal.createdAt) > 0 ? Math.round(Number(meal.createdAt)) : Date.now());
  const mealKey = meal.mealKey ?? meal.meal_key ?? 'snack';
  const grams = meal.grams === null || meal.grams === undefined ? null : Number(meal.grams);

  db.prepare(`
    INSERT INTO saved_meals (id, user_id, name, meal_key, kcal, prot, carb, fat, grams, created_at)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    ON CONFLICT(id) DO UPDATE SET
      name = excluded.name,
      meal_key = excluded.meal_key,
      kcal = excluded.kcal,
      prot = excluded.prot,
      carb = excluded.carb,
      fat = excluded.fat,
      grams = excluded.grams
    WHERE saved_meals.user_id = excluded.user_id
  `).run(id, uid, meal.name, mealKey, meal.kcal, meal.prot, meal.carb, meal.fat, grams, createdAt);

  return {
    id,
    name: meal.name,
    mealKey,
    kcal: Number(meal.kcal) || 0,
    prot: Number(meal.prot) || 0,
    carb: Number(meal.carb) || 0,
    fat: Number(meal.fat) || 0,
    grams,
    createdAt,
  };
}

export function removeSavedMeal(userId, mealId) {
  const res = db.prepare('DELETE FROM saved_meals WHERE user_id = ? AND id = ?').run(userId, mealId);
  return res.changes > 0;
}

/* ── kelly chat messages ── */

function safeParseArray(raw) {
  try {
    const parsed = JSON.parse(raw || '[]');
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

function mapKellyMessage(row) {
  return {
    id: Number(row.id),
    userId: Number(row.user_id),
    role: row.role,
    content: row.content,
    source: row.source || 'local',
    actions: safeParseArray(row.actions_json),
    matchedDocs: safeParseArray(row.matched_docs_json),
    createdAt: Number(row.created_at) || 0,
  };
}

export function listKellyMessages(userId, limit = 80) {
  const safeLimit = Math.max(1, Math.min(200, Math.round(Number(limit) || 80)));
  const rows = db.prepare(
    `SELECT id, user_id, role, content, source, actions_json, matched_docs_json, created_at
     FROM (
       SELECT id, user_id, role, content, source, actions_json, matched_docs_json, created_at
       FROM kelly_messages
       WHERE user_id = ?
       ORDER BY created_at DESC, id DESC
       LIMIT ?
     )
     ORDER BY created_at ASC, id ASC`
  ).all(userId, safeLimit);
  return rows.map(mapKellyMessage);
}

export function appendKellyMessage(userId, { role, content, source = 'local', actions = [], matchedDocs = [], createdAt = Date.now() }) {
  const safeRole = role === 'assistant' ? 'assistant' : 'user';
  const safeSource = String(source || 'local').slice(0, 32);
  const safeContent = String(content ?? '').slice(0, 12000);
  const safeActions = Array.isArray(actions) ? actions : [];
  const safeDocs = Array.isArray(matchedDocs) ? matchedDocs : [];
  const ts = Number.isFinite(Number(createdAt)) && Number(createdAt) > 0 ? Math.round(Number(createdAt)) : Date.now();
  const { lastInsertRowid } = db.prepare(
    `INSERT INTO kelly_messages (user_id, role, content, source, actions_json, matched_docs_json, created_at)
     VALUES (?, ?, ?, ?, ?, ?, ?)`
  ).run(userId, safeRole, safeContent, safeSource, JSON.stringify(safeActions), JSON.stringify(safeDocs), ts);
  const row = db.prepare(
    'SELECT id, user_id, role, content, source, actions_json, matched_docs_json, created_at FROM kelly_messages WHERE id = ?'
  ).get(lastInsertRowid);
  return mapKellyMessage(row);
}

export function clearKellyMessages(userId) {
  const res = db.prepare('DELETE FROM kelly_messages WHERE user_id = ?').run(userId);
  return res.changes;
}

export function seedIfEmpty() {
  seedFoodsIfNeeded();
  const { c } = db.prepare('SELECT COUNT(*) AS c FROM users').get();
  if (c > 0) return;
  tx(() => {
    const insert = db.prepare(
      'INSERT INTO users (name, color, subtitle, start_weight, goal_weight, macros, prefs, created_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?)'
    );
    for (const u of SEED_USERS) {
      const { lastInsertRowid: id } = insert.run(
        u.name, u.color, u.subtitle, u.startWeight, u.goalWeight,
        JSON.stringify(u.macros), JSON.stringify(u.prefs || {}), Date.now()
      );
      setPlan(id, u.days);
      setPlanDefaults(id, u.days);
      setWeek(id, u.week);
    }
  });
  console.log('Seeded users:', SEED_USERS.map(u => u.name).join(', '));
}
