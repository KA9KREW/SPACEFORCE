CREATE TABLE IF NOT EXISTS players (
  id TEXT PRIMARY KEY,
  handle TEXT NOT NULL,
  glicko_rating REAL NOT NULL DEFAULT 1500,
  glicko_rd REAL NOT NULL DEFAULT 350,
  glicko_vol REAL NOT NULL DEFAULT 0.06,
  wins INTEGER NOT NULL DEFAULT 0,
  losses INTEGER NOT NULL DEFAULT 0,
  tier TEXT NOT NULL DEFAULT 'Silver'
);

CREATE TABLE IF NOT EXISTS matches (
  id TEXT PRIMARY KEY,
  mode TEXT NOT NULL,
  seed INTEGER NOT NULL,
  winner_id TEXT,
  winner_faction TEXT,
  loser_faction TEXT,
  victory_type TEXT NOT NULL,
  turn_count INTEGER NOT NULL,
  replay_key TEXT,
  created_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS daily_scores (
  day_key TEXT NOT NULL,
  player_id TEXT NOT NULL,
  score REAL NOT NULL,
  turns INTEGER NOT NULL,
  faction TEXT NOT NULL,
  PRIMARY KEY (day_key, player_id)
);

CREATE INDEX IF NOT EXISTS idx_players_rating ON players (glicko_rating DESC);
CREATE INDEX IF NOT EXISTS idx_matches_created ON matches (created_at DESC);
CREATE INDEX IF NOT EXISTS idx_daily_score ON daily_scores (day_key, score DESC);
