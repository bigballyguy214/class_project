-- Nightlife Autopilot | Group 7 | PostgreSQL schema
-- Contains no connection strings or credentials. Apply before running seed.py.
BEGIN;
CREATE TABLE IF NOT EXISTS venues (
    osm_id TEXT PRIMARY KEY,
    name TEXT NOT NULL CHECK (length(trim(name)) > 0),
    amenity TEXT NOT NULL,
    lat DOUBLE PRECISION CHECK (lat BETWEEN -90 AND 90),
    lon DOUBLE PRECISION CHECK (lon BETWEEN -180 AND 180),
    addr TEXT,
    postcode TEXT,
    opening_hours TEXT,
    outdoor_seating TEXT,
    website TEXT
);
CREATE INDEX IF NOT EXISTS venues_postcode_idx ON venues(postcode);
CREATE INDEX IF NOT EXISTS venues_amenity_idx ON venues(amenity);
CREATE TABLE IF NOT EXISTS venue_features (
    osm_id TEXT PRIMARY KEY REFERENCES venues(osm_id),
    borough TEXT,
    primary_genre TEXT,
    vibe TEXT,
    capacity_band TEXT,
    price_tier INTEGER,
    crowd_avg_age DOUBLE PRECISION,
    wait_minutes DOUBLE PRECISION
);
CREATE INDEX IF NOT EXISTS venue_features_borough_idx ON venue_features(borough);
COMMIT;
