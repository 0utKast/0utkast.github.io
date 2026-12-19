-- Civ2Web Online Database Schema (Cloudflare D1 / SQLite)

CREATE TABLE IF NOT EXISTS users (
  id TEXT PRIMARY KEY,
  username TEXT UNIQUE NOT NULL,
  display_name TEXT NOT NULL,
  password_hash TEXT NOT NULL,
  password_salt TEXT NOT NULL,
  created_at TEXT NOT NULL,
  last_login_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS sessions (
  token_hash TEXT PRIMARY KEY,
  user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  created_at TEXT NOT NULL,
  expires_at TEXT NOT NULL
);

CREATE INDEX IF NOT EXISTS idx_sessions_user ON sessions (user_id);
CREATE INDEX IF NOT EXISTS idx_sessions_expires ON sessions (expires_at);

CREATE TABLE IF NOT EXISTS cloud_saves (
  user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  slot_key TEXT NOT NULL,
  r2_key TEXT NOT NULL,
  civ_name TEXT NOT NULL,
  turn INTEGER NOT NULL,
  year INTEGER NOT NULL,
  map_name TEXT NOT NULL,
  size_bytes INTEGER NOT NULL,
  updated_at TEXT NOT NULL,
  PRIMARY KEY (user_id, slot_key)
);

CREATE INDEX IF NOT EXISTS idx_cloud_saves_user_updated ON cloud_saves (user_id, updated_at DESC);

CREATE TABLE IF NOT EXISTS hall_of_fame (
  id TEXT PRIMARY KEY,
  user_id TEXT REFERENCES users(id) ON DELETE SET NULL,
  player_name TEXT NOT NULL,
  civ_name TEXT NOT NULL,
  leader_name TEXT NOT NULL,
  color_id INTEGER NOT NULL,
  victory_kind TEXT NOT NULL,
  won INTEGER NOT NULL,
  score INTEGER NOT NULL,
  rating_pct INTEGER NOT NULL,
  rank_title TEXT NOT NULL,
  turn INTEGER NOT NULL,
  year INTEGER NOT NULL,
  colonists INTEGER NOT NULL,
  map_name TEXT NOT NULL,
  created_at TEXT NOT NULL
);

CREATE INDEX IF NOT EXISTS idx_hof_rank ON hall_of_fame (score DESC, won DESC, turn DESC);
CREATE INDEX IF NOT EXISTS idx_hof_user ON hall_of_fame (user_id, score DESC);

CREATE TABLE IF NOT EXISTS rate_limits (
  bucket_key TEXT PRIMARY KEY,
  count INTEGER NOT NULL,
  reset_at INTEGER NOT NULL
);
