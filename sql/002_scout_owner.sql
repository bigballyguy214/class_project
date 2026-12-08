-- Scout reports (crowd-sourced "what is it like right now") and owner updates (cover, DJ, offer).
-- Safe to run more than once.

CREATE TABLE IF NOT EXISTS scout_reports (
  id serial PRIMARY KEY,
  osm_id text NOT NULL,
  scout_name text NOT NULL,
  crowd integer NOT NULL,
  dancing text NOT NULL,
  line_minutes integer NOT NULL,
  cover_usd integer,
  genre text,
  points integer NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  is_demo boolean NOT NULL DEFAULT false
);

CREATE TABLE IF NOT EXISTS owner_updates (
  id serial PRIMARY KEY,
  osm_id text NOT NULL,
  cover_usd integer,
  dj text,
  offer text,
  created_at timestamptz NOT NULL DEFAULT now(),
  expires_at timestamptz NOT NULL,
  is_demo boolean NOT NULL DEFAULT false
);

-- is_demo marks sample rows added by scripts/seed_sample_scouts.py. The API never sets it.
-- These lines add the column to tables that were created before it existed.
ALTER TABLE scout_reports ADD COLUMN IF NOT EXISTS is_demo boolean NOT NULL DEFAULT false;
ALTER TABLE owner_updates ADD COLUMN IF NOT EXISTS is_demo boolean NOT NULL DEFAULT false;

-- Newest reports for one venue, and the 7-day stats on the owner screen.
CREATE INDEX IF NOT EXISTS scout_reports_venue_time ON scout_reports (osm_id, created_at);
-- Leaderboard totals and the 10-minute rule look up by scout.
-- Queries compare lower(scout_name), so the index must be on lower(scout_name) or Postgres never uses it.
CREATE INDEX IF NOT EXISTS scout_reports_scout_lower ON scout_reports (lower(scout_name), created_at);
DROP INDEX IF EXISTS scout_reports_scout;
-- Latest unexpired update for one venue.
CREATE INDEX IF NOT EXISTS owner_updates_venue_expiry ON owner_updates (osm_id, expires_at);
