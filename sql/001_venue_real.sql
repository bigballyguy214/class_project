-- Real venue data collected from Google Maps (see the model repo for how it was built).
-- New table only: venues and venue_features are not changed.
CREATE TABLE IF NOT EXISTS venue_real (
  osm_id text PRIMARY KEY,
  google_title text,
  google_place_id text,
  address text,
  google_rating real,
  google_review_count integer,
  permanently_closed boolean DEFAULT false,
  google_types text,            -- pipe-separated
  price_pp_usd real,            -- median price per person reported by reviewers
  price_tier_real integer,      -- 1 to 4, same bands as the budget question
  wait_min real,                -- average wait in minutes reported by reviewers
  noise_level text,
  n_reviews integer,            -- reviews the estimates above are based on
  primary_genre text,
  vibe text,
  capacity_band text,
  crowd_age_band text,
  tag_confidence text,
  hours text                    -- opening hours by weekday, as JSON
);
