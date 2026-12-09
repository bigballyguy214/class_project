# Nightlife Autopilot: Group 7

Tell the app the night you want and it tells you where to go. Flask API plus a React (Vite) frontend over 1,511 New York bars and clubs.

Live: https://app-production-421d9b9a.up.railway.app

## What it does

- **Tonight.** Seven quick picks (music and vibe take several choices; crowd size, budget, line limit, where you are coming from, age), plus what matters most to you, then one top pick and two alternates, each with a predicted rating out of 10 and plain reasons.
- **Venue profile.** Real Google rating, price per person, typical wait and noise for a venue, the music and vibe reviewers describe, and why it does or does not fit you.
- **Browse.** Search all venues by name and filter by borough, music and vibe (several at once), price and type, sorted by your match score.
- **Scout.** A ten-second report on what a venue is like right now (crowd, dancing, line, cover, music). Reports earn points and show on the venue's profile.
- **Ranks.** The scouts with the most points.
- **Venues.** A venue sees its scout reports for the week. After its owner is verified, it can post tonight's update (cover, DJ, offer) and weekly regulars, shown with a Verified badge.
- **Live data.** Scout reports from the last 2 hours replace the typical wait in the match, and scouts' music fills in venues Google reviews say nothing about.
- **Distance.** Optionally share your exact location to rank by real distance and sort Browse by Nearest.
- **Saved and share.** Save venues on your device, filter Browse to them, and share a venue link.
- **Photos.** Each venue shows its Google photo when the server has a Google Maps key, and a cover in its vibe colours otherwise.

The predicted rating comes from model v2, a linear regression fitted on real Google review ratings of these venues. Your priorities scale its terms: Top counts a factor three times, Don't mind leaves it out, and all Normal is the plain model. Fitting and evaluation live in the model repo, [V1_model](https://github.com/bigballyguy214/V1_model) (`v2/`). This repo only holds the fitted numbers and the decision rule, in `model.py`.

## Setup

```bash
git clone https://github.com/bigballyguy214/class_project.git
cd class_project
python3 -m venv .venv
source .venv/bin/activate
pip install -r requirements.txt
```

On Windows: `.\.venv\Scripts\activate`.

Create a local `.env` (gitignored) with the Railway database URL. Ask a teammate for `DATABASE_URL`; do not commit it.

```
DATABASE_URL=postgresql://USER:PASSWORD@HOST:PORT/Project
```

## Run locally

Use two terminals.

Backend:

```bash
python3 app.py
```

Frontend:

```bash
cd frontend && npm install && npm run dev
```

Open the Vite URL (http://localhost:5173). Vite forwards `/api` to the Flask app on port 8000.
Stop each server with `Ctrl+C`.

## Code map

| File | What it holds |
|---|---|
| `app.py` | Creates the app, registers one route file per feature area, serves the built frontend |
| `model.py` | Model v2: fitted weights, how inputs are built, the decision rule and the reasons |
| `prefs.py` | The seven preference inputs and their allowed values |
| `hours.py` | Opening hours: which day counts as tonight (until 5 AM it is still last night) and whether a venue is open |
| `db.py` | Database connection and the venue list |
| `routes_tonight.py` | `GET /api/venues` (the model endpoint, same path as v1), `GET /api/venue`, `GET /api/choices` |
| `routes_browse.py` | `GET /api/browse`: search, filters, sorting and paging |
| `routes_scout.py` | `POST /api/reports`, `GET /api/reports`, `GET /api/leaderboard` |
| `routes_owner.py` | `GET /api/owner`, `POST /api/owner/claims` (ask to be verified), `POST /api/owner/updates` and `POST /api/owner/regulars` (verified owners only), `GET/POST /api/admin/claims` (team review) |
| `routes_photos.py` | `GET /api/photo`: the venue's Google photo, through the server so the key stays private |
| `sql/`, `scripts/`, `data/` | New tables, the loader for the real venue data, the sample Scout data seeder and the owner claim review script |
| `frontend/src/` | `App.jsx` (shell), `routes.js` (screens), `screens/`, `ui/` (shared components), `index.css` (design tokens) |
| `docs/` | One short PRD per feature |
| `tests/` | Model and API tests (see Tests below) |

## Database

Existing tables `venues` and `venue_features` are unchanged. Real venue data sits in a new table, `venue_real`. Scout reports and owner updates sit in two more new tables, `scout_reports` and `owner_updates`.

```bash
python3 scripts/load_venue_real.py     # creates venue_real and loads data/venue_real.csv
python3 scripts/create_scout_tables.py # creates scout_reports and owner_updates
```

Both scripts are safe to run again. The first only touches `venue_real`; the second only creates what is missing.

If a test or a prank leaves rows you want gone:

```sql
DELETE FROM scout_reports WHERE lower(scout_name) = lower('the name');
DELETE FROM owner_updates WHERE id = 123;
```

### Owner verification

An owner asks to be verified on the Venues tab (name, work email, role, and how to check they work there). Their browser keeps a secret key; the database keeps only its hash. Check each claim, for example by calling the venue's public number and asking for the person, then approve or reject it:

```bash
python3 scripts/review_owner_claims.py                 # list claims waiting for review
python3 scripts/review_owner_claims.py approve 12
python3 scripts/review_owner_claims.py reject 12 "Could not reach the venue"
```

Or review in the app: set `ADMIN_KEY` on the Railway app service to a long random value, share it with the team, and open `#/admin` (also linked at the bottom of the Venues tab). Without `ADMIN_KEY` the page stays off.

The `owner_claims` and `owner_regulars` tables (`sql/003_owner_claims.sql`) are created on the app's first owner request, or by the review script.

### Sample data

`python3 scripts/seed_sample_scouts.py` fills the scout tables with about 12 sample scouts, 150 reports on about 45 venues and 8 owner updates, so the Ranks, venue profile and Owner screens have something to show. It first deletes its own earlier rows, so it is safe to run again, and it never touches real rows. Sample rows have `is_demo = true` and show a "Sample" tag in the app. To remove them:

```sql
DELETE FROM scout_reports WHERE is_demo;
DELETE FROM owner_updates WHERE is_demo;
```

The `is_demo` column comes from `sql/002_scout_owner.sql`, so run `python3 scripts/create_scout_tables.py` on a database before the code that reads it goes live there.

## Tests

The API tests need an empty Postgres database on your own machine (they create tables and write rows, and refuse any remote database):

```bash
pip install -r requirements-dev.txt
TEST_DATABASE_URL=postgresql://postgres@localhost:5432/test python3 -m pytest -q
```

Without `TEST_DATABASE_URL` only the model tests run. GitHub Actions runs all of them, and builds the frontend, on every push to `main` (`.github/workflows/test.yml`).

## Deploy

Railway builds from `Dockerfile` on every push to `main`. Set `DATABASE_URL` on the app service (internal Postgres host, database name `Project`). The image must not include `.env`.

Optional: set `GOOGLE_MAPS_API_KEY` (a Google Cloud key with the Places API (New) turned on) to show venue photos. Each venue's first photo costs one Place Details and one Place Photo call, then the server keeps it for 12 hours. Without the key the app shows drawn covers.
