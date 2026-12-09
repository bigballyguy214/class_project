-- Owner verification. A venue owner sends a claim; a teammate checks it and approves or rejects it
-- (scripts/review_owner_claims.py). Only an approved claim's secret key can post owner updates.
-- Safe to run more than once. The app also runs it on its first owner request.

CREATE TABLE IF NOT EXISTS owner_claims (
  id serial PRIMARY KEY,
  osm_id text NOT NULL,
  owner_name text NOT NULL,
  email text NOT NULL,
  role text NOT NULL,
  proof text NOT NULL,
  key_hash text NOT NULL UNIQUE,     -- sha256 of the secret key; the key itself is only ever in the owner's browser
  status text NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'approved', 'rejected')),
  review_note text,
  created_at timestamptz NOT NULL DEFAULT now(),
  reviewed_at timestamptz
);
CREATE INDEX IF NOT EXISTS owner_claims_venue ON owner_claims (osm_id, status);

-- Which updates came from a verified owner. Updates posted before verification existed stay unverified.
ALTER TABLE owner_updates ADD COLUMN IF NOT EXISTS claim_id integer REFERENCES owner_claims (id);

-- Weekly regulars a verified owner sets once, e.g. Friday: "House DJs from 10 PM, $6 beers until 11".
CREATE TABLE IF NOT EXISTS owner_regulars (
  osm_id text NOT NULL,
  weekday text NOT NULL CHECK (weekday IN ('monday', 'tuesday', 'wednesday', 'thursday', 'friday', 'saturday', 'sunday')),
  note text NOT NULL,
  claim_id integer NOT NULL REFERENCES owner_claims (id),
  updated_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (osm_id, weekday)
);
