# PRD: model v2 behind the same endpoint

## The problem
Model v1 was fitted on a generated survey, and the venue attributes it used (music, vibe, size, price, wait) were generated too. On real ratings it predicts about 7 out of 10 for everything while real nights average about 9, so its scores cannot be trusted. Users need a score that reflects how real people rated these venues.

## The user
Someone choosing where to go tonight. They answer 7 quick questions and want one place that fits, with reasons they can check.

## What changed from v1
- **Data:** 36,531 real Google review ratings of our venues by 12,553 reviewers, instead of 60,440 generated survey rows.
- **Venue facts:** real Google rating, review count, price per person and wait from reviewers, plus music, vibe and crowd tags read from review text, stored in the new `venue_real` table.
- **Inputs:** the same 7 questions. The model adds two venue-quality inputs (Google rating steadied for small review counts, and review count) and swaps the age gap in years for an age-band match.
- **Family:** still a linear regression, so the app code is the same arithmetic with new numbers.
- **Decision rule:** recommend when the predicted rating beats the average real rating (9.08 out of 10). Tonight's pick is the top-scored venue that also fits the user's picks (their music or vibe, inside budget and line limit).

Fitting and evaluation live in the model repo (`v2/fit_v2.py`). This repo only holds the fitted numbers in `model.py`.

## Acceptance criteria
- `GET /api/venues` with the 7 preferences still returns `name`, `amenity`, `score` and `recommend` for every open venue, best first, as in v1.
- `GET /api/choices` reports `"model_version": "v2"`.
- Each item carries `reasons.good` and `reasons.watch` in plain words and a `fits` flag.
- With `fit=1&limit=3` the response is the three venues Tonight shows.
- Changing the music or vibe preference changes the top pick.
- A venue with no Google match still gets a score (the city-average rating is used) and never crashes the endpoint.
- Permanently closed venues never appear.

## Data needed
- `venues`, `venue_features` (borough only) and `venue_real` (loaded by `scripts/load_venue_real.py` from `data/venue_real.csv`).
- The 7 preferences from the query string.

## Endpoint contract
`GET /api/venues?age=&home_borough=&primary_genre_pref=&preferred_vibe=&crowd_size_pref=&nightly_budget=&max_line_wait_min=[&fit=1][&limit=n]`

Response: a list, best first.
```json
[{"osm_id": "node/1", "name": "Lot Radio", "amenity": "bar", "score": 9.61, "recommend": "yes", "fits": true,
  "borough": "Brooklyn", "primary_genre": "House/Techno", "vibe": "Underground/experimental",
  "price_tier": 1, "wait_minutes": 0, "google_rating": 4.7, "google_review_count": 509,
  "reasons": {"good": ["Plays your music (House/Techno)"], "watch": ["In Brooklyn, not your borough"]}}]
```
A missing or invalid preference returns 400 with `{"error": "Invalid <name>"}`.

## The screen
The score appears on Tonight (top pick and two alternates), on every Browse card and on the venue profile, always as a number out of 10 with its reasons.
