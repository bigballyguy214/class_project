# Changelog

## v2.3 (December 9, 2026): live data, distance, saved venues, owner tools, tests

- **Scout reports count in the score.** Reports from the last 2 hours replace a venue's typical wait with the line scouts saw, and add a reason such as "Scouted 12 min ago: line about 20 min, crowd 4 of 5". Sample reports never count.
- **Scouts fill in missing music.** When Google reviews name no genre, the genre named most in the last 30 days of scout reports (at least 2) is used for matching and Browse, and reads "Scouts hear your music".
- **Real distance.** "Use my exact location" in Set the vibe (optional, rounded to about 100 m, kept on the device). With it, distance replaces "a different borough" (5 km counts like another borough), cards show "1.2 km", and Browse can sort by Nearest (`lat`, `lon`, `sort=distance`).
- **Saved venues and sharing.** Save a venue from its page; Browse has a Saved filter (`/api/browse?ids=`). Share opens the phone's share sheet, or copies the link.
- **Weekly regulars.** Verified owners set what happens every week ("Fridays: house DJs from 10 PM"). Guests see them on the venue page, tonight's first (`POST /api/owner/regulars`, table `owner_regulars`).
- **Claim review in the app.** `#/admin` lists pending, approved and rejected claims with Approve and Reject buttons. Turned on by setting `ADMIN_KEY` on the server; the team enters that key on the page.
- **Tests.** `tests/` covers the model rules and the API (multi-picks, priorities, distance, saved, owner verification, regulars, claim review, live reports). They run on every push to main through GitHub Actions, which also builds the frontend.

## v2.2 (December 9, 2026): feedback fixes

- **Pick several music genres and vibes.** "Set the vibe" and the Browse filters take any number of genres and vibes. Browse keeps the filter sheet open while you pick, and shows venues playing any of them. The API takes the parameter once per value (`?primary_genre_pref=A&primary_genre_pref=B`, `?genre=A&genre=B`). Picks saved in the old one-genre format are converted on load.
- **Personal priorities.** "What matters most to you?" sets Music, Vibe, Crowd, Budget, Line, Distance and Google rating to Don't mind, Normal or Top. Top counts the factor's model terms three times; Don't mind drops them, and also skips that check when choosing Tonight's pick. All Normal is exactly model v2. Sent as `w_music`, `w_vibe`, … (0, 1 or 2). Lists now sort by the uncapped score (`rank`), so venues above 10 no longer tie.
- **Owner verification.** Owners send a claim (name, work email, role, how to check) and get a secret key kept in their browser. A teammate approves or rejects it with `scripts/review_owner_claims.py`. Only an approved owner can post updates (403 otherwise), and their updates show a Verified badge. New table `owner_claims` (`sql/003_owner_claims.sql`), created automatically on the first owner request.
- **Owner features are easy to find.** "Venues" is now a tab, the owner screen lists what venues get before asking for anything, and every venue profile links to "Own or manage this place?".
- **Venue pictures.** Cards, Tonight's pick and the venue profile show the venue's Google photo when `GOOGLE_MAPS_API_KEY` is set (`GET /api/photo`, through the server so the key stays private). Without a key or a photo they show a cover in the venue's vibe colours. The profile links to more photos on Google Maps.

## v2.1 (December 8, 2026): open tonight

- **Tonight never picks a closed venue.** Venues whose Google hours say they are closed tonight (or close before 9 PM) are left out of the top pick and alternates. Venues with no hours on file can still be picked.
- **Hours follow the night, not the calendar.** Until 5 AM, "tonight" means the evening before, so at 1 AM on Saturday the app uses Friday's hours (`hours.py`).
- **Every venue card shows tonight's hours**: "Open until 2 AM" in green, or "Closed tonight" / "Closes at 3 PM" in red. The top pick's fact strip starts with "Tonight: Until 2 AM" and stays on one row.
- **Browse has an "Open tonight" filter**, first in the chip row and in the filter sheet (`/api/browse?open=1`).
- **Venue profile** shows tonight's status under the name, and its hours table highlights tonight's day using the same 5 AM rule.
- `/api/venues`, `/api/browse` and `/api/venue` now return `open_tonight` (true, false, or null when unknown) and `tonight_hours`.
- Added a favicon (the browser no longer logs a 404 on every page).

## v2 (December 2026)

Compared with v1 (`main` at 22349ab, "Color-code venue types in the results table").

### Part 1: model v2, Tonight pick, venue profile
- **Model v2** behind the same endpoint as v1 (`GET /api/venues`, old `/venues` path still works). Linear regression fitted on real Google review ratings; weights in `model.py` match `v2/outputs/model_v2.json` in the model repo exactly. Recommends a venue when its predicted rating (out of 10) beats the average real rating (9.08).
- **Real venue data:** new `venue_real` table (1,413 venues matched to Google: rating, reviews, price per person, wait, noise, hours, closed flag, music/vibe/crowd tags). Loader: `scripts/load_venue_real.py`. `venues` and `venue_features` are untouched.
- **Tonight screen:** seven picks, then one top pick and two alternates, restricted to venues that have the user's music or vibe and stay within budget and line limit (`fit=1`), with plain-language reasons.
- **Venue profile:** facts, hours, why it fits, Open in Maps.
- App split into one route file per feature (`routes_*.py`), `prefs.py`, `db.py` (venue list cached for 60 s).
- New React shell: hash routing, tabs, phone frame on wide screens, shared UI components.

### Part 2: Browse, Scout, Ranks, owner dashboard
- **Browse** (`GET /api/browse`): search by name, filter by borough, music, vibe, price and type, sort by match / rating / name, paging. Filters live in the URL, so links can be shared.
- **Scout reports** (`POST/GET /api/reports`): 10-second report on crowd, dancing, line, optional cover and music. 10 points, 15 with cover and music. One report per venue per scout every 10 minutes, and one report per scout every 30 seconds.
- **Ranks** (`GET /api/leaderboard`): top 20 scouts by points.
- **For venues** (`GET /api/owner`, `POST /api/owner/updates`): a venue's scout stats for the last 7 days, and a timed update (cover, DJ, offer) shown on its profile. No login in this class version.
- New tables `scout_reports` and `owner_updates` (`sql/002_scout_owner.sql`, `scripts/create_scout_tables.py`).
- One PRD per feature in `docs/`.

### Fixes from the pre-push review
- `GET /api/venues?limit=` with a negative number silently cut venues off the end of the list (`limit=-2` returned all but the last two), and `limit=0` or text returned everything. It now answers 400 unless `limit` is a whole number of at least 1.
- Browse: if saved preferences stop being valid (for example an option is renamed), the list showed "Invalid age" with a Retry button that could never work. It now says the saved picks are out of date and links to Set the vibe, as Tonight already did.
- `scout_reports_scout` index was on `scout_name`, but every query filters on `lower(scout_name)`, so Postgres could not use it. Replaced with an index on `(lower(scout_name), created_at)`. Takes effect after `python scripts/create_scout_tables.py` is run again.
- Removed an unused import in `Tonight.jsx`.

### Checked and fine
- All API endpoints return the expected data and reject bad input with a 400 and a message (tested against the group database, read-only).
- Features are built the same way in the app as in training (missing price, wait and rating handled the same).
- `data/venue_real.csv` matches the table schema (no duplicate ids, all hours JSON valid).
- Frontend builds with no errors.

### Known limits (not changed)
- Owner updates and scout names have no login: anyone can post for any venue or use any scout name. Stated on screen.
- The Docker image runs Flask's development server (`python app.py`), as v1 did. Fine for the class demo; a real launch would use gunicorn.
- The match colour bands in `frontend/src/format.js` repeat the 9.08 cut-off from `model.py` by hand; if the model is refitted, update both.
- README setup still says to clone `bigballyguy214/class_project`; update it if this repo becomes the final home.
