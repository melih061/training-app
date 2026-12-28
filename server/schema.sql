-- Training App - Complete SQLite Schema Blueprint
-- Version: 3 (kelly_chat_messages)
--
-- Notes for future Postgres / Supabase migration:
--   - INTEGER PRIMARY KEY AUTOINCREMENT -> BIGSERIAL / GENERATED ALWAYS AS IDENTITY
--   - REAL -> DOUBLE PRECISION (or NUMERIC for exact weights/measurements)
--   - TEXT ISO dates (YYYY-MM-DD) -> DATE
--   - INTEGER Unix ms timestamps -> BIGINT (or TIMESTAMPTZ)
--   - JSON stored as TEXT -> JSONB
--   - COLLATE NOCASE unique index -> citext or LOWER(name) unique index

PRAGMA journal_mode = WAL;
PRAGMA busy_timeout = 5000;
PRAGMA foreign_keys = ON;

-- ── Schema Migrations ─────────────────────────────────────────────────────

CREATE TABLE IF NOT EXISTS schema_migrations (
  version INTEGER PRIMARY KEY,
  name TEXT NOT NULL,
  applied_at INTEGER NOT NULL
);

-- ── Core Users & Auth ─────────────────────────────────────────────────────

CREATE TABLE IF NOT EXISTS users (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  name TEXT NOT NULL,
  color TEXT NOT NULL DEFAULT '#34D399',
  subtitle TEXT NOT NULL DEFAULT '',
  start_weight REAL,
  goal_weight REAL,
  macros TEXT NOT NULL DEFAULT '{}',
  prefs TEXT NOT NULL DEFAULT '{}',
  password_hash TEXT,
  password_salt TEXT,
  created_at INTEGER NOT NULL
);
CREATE UNIQUE INDEX IF NOT EXISTS idx_users_name_unique ON users(name COLLATE NOCASE);

CREATE TABLE IF NOT EXISTS auth_sessions (
  token TEXT PRIMARY KEY,
  user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  created_at INTEGER NOT NULL,
  expires_at INTEGER NOT NULL,
  user_agent TEXT NOT NULL DEFAULT ''
);
CREATE INDEX IF NOT EXISTS idx_auth_sessions_user ON auth_sessions(user_id);
CREATE INDEX IF NOT EXISTS idx_auth_sessions_exp ON auth_sessions(expires_at);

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

-- ── Training Plan & Logs ──────────────────────────────────────────────────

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

-- ── Body, Habits & Daily Check-ins ────────────────────────────────────────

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

CREATE TABLE IF NOT EXISTS habits (
  user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  date TEXT NOT NULL,
  key TEXT NOT NULL,
  value INTEGER NOT NULL DEFAULT 0,
  PRIMARY KEY (user_id, date, key)
);

-- Migration 2: structured daily readiness/hydration check-ins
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

-- Migration 2: post-workout pump & fatigue ratings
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

-- ── Nutrition & Foods ─────────────────────────────────────────────────────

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
  grams INTEGER,
  source TEXT NOT NULL DEFAULT 'quick',
  food_id TEXT,
  ts INTEGER NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_nutrition_user_date ON nutrition_logs(user_id, date);

-- Migration 2: reusable saved meals per user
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

-- ── GPS Activities, Routes & Shoes ────────────────────────────────────────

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
  shoe_id INTEGER,
  notes TEXT NOT NULL DEFAULT '',
  rpe INTEGER,
  workout_type TEXT NOT NULL DEFAULT 'locker',
  ts INTEGER NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_gps_user_date ON gps_activities(user_id, date);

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

-- ── Coach Proposals ───────────────────────────────────────────────────────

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

-- ── Kelly Chat Messages ──────────────────────────────────────────────────

-- Migration 3: persistent chat history for Kelly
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
