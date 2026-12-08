# Nightlife Autopilot: Group 7

Tell the app the night you want and it tells you where to go. Flask API plus a React (Vite) frontend over 1,511 New York bars and clubs.

Live: https://app-production-421d9b9a.up.railway.app

## What it does

- **Tonight.** Seven quick picks (music, vibe, crowd size, budget, line limit, where you are coming from, age), then one top pick and two alternates, each with a predicted rating out of 10 and plain reasons.
- **Venue profile.** Real Google rating, price per person, typical wait and noise for a venue, the music and vibe reviewers describe, and why it does or does not fit you.

The predicted rating comes from model v2, a linear regression fitted on real Google review ratings of these venues. Fitting and evaluation live in the model repo, [V1_model](https://github.com/bigballyguy214/V1_model) (`v2/`). This repo only holds the fitted numbers and the decision rule, in `model.py`.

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
| `db.py` | Database connection and the venue list |
| `routes_tonight.py` | `GET /api/venues` (the model endpoint, same path as v1), `GET /api/venue`, `GET /api/choices` |
| `sql/`, `scripts/`, `data/` | New tables and the loader for the real venue data |
| `frontend/src/` | `App.jsx` (shell), `routes.js` (screens), `screens/`, `ui/` (shared components), `index.css` (design tokens) |
| `docs/` | One short PRD per feature |

## Database

Existing tables `venues` and `venue_features` are unchanged. Real venue data sits in a new table, `venue_real`.

```bash
python scripts/load_venue_real.py     # creates venue_real and loads data/venue_real.csv
```

The script is safe to run again. It only touches `venue_real`.

## Deploy

Railway builds from `Dockerfile` on every push to `main`. Set `DATABASE_URL` on the app service (internal Postgres host, database name `Project`). The image must not include `.env`.
