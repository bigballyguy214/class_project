# PRD: Owner dashboard

## Problem

A venue owner or manager cannot tell people what tonight looks like (a free-entry offer, a guest DJ, a lower cover) and has no view of what guests are saying about the place this week. Guests only see the venue's typical profile.

## User

A bar, pub or club owner or manager who wants tonight's crowd to know something and wants a quick read on how busy the place has been.

## Acceptance criteria

1. The owner picks their venue and sees its name, type, borough, Google rating and review count.
2. The owner sees what scouts reported at their venue in the last 7 days: number of reports, average crowd (1 to 5), average line in minutes, and how long ago the last report was. With no reports the screen says "No scout reports in the last 7 days" and does not show zeros as if they were data.
3. The owner can post a tonight update with a cover (one of four ranges: Free, Under $10, $10 to $20, $20+), a DJ name, an offer, or any mix. At least one is needed. Empty text counts as missing. The DJ name is at most 60 characters and the offer at most 120.
4. The owner chooses how long the update stays live: 3, 6 (default) or 12 hours on the screen (the endpoint accepts 1 to 12). When it expires it disappears on its own.
5. The latest live update is shown on the owner screen and on the venue profile (through the `VenueLive` block) with how long ago it was posted.
6. The screen states plainly that there is no login in this version: anyone who knows the venue can post, so updates are unverified.
7. Loading, error and empty states are visible.
8. Sample rows carry a Sample tag wherever they appear.

## Sample data

`scripts/seed_sample_scouts.py` also adds about 8 sample owner updates (a DJ or act line and a short offer, no real people or brands), live for three days, and sample scout reports that feed the 7-day stats. Both are marked `is_demo = true`. `GET /api/owner` returns `is_demo` on `update` and `sample_reports_7d` in `stats`. The venue profile and the "Live now" preview show a "Sample" tag on a sample update, and the owner screen says "Includes N sample reports." under the tiles. Run the script again to reset it, or remove the rows with `DELETE FROM owner_updates WHERE is_demo;` and `DELETE FROM scout_reports WHERE is_demo;`. Updates posted through the app are never sample.

## Data needed

Table `owner_updates` (created by `sql/002_scout_owner.sql`):

| Column | Meaning |
|---|---|
| `id` | serial primary key |
| `osm_id` | venue id |
| `cover_usd` | optional whole dollars, 0 to 200 |
| `dj` | optional text, at most 60 characters |
| `offer` | optional text, at most 120 characters |
| `created_at` | timestamp, default now |
| `expires_at` | when the update stops showing |
| `is_demo` | true for sample rows added by the seed script, default false |

Index: `(osm_id, expires_at)`. The latest live update is the newest row with `expires_at` in the future. Old rows stay in the table; they are simply not shown.

Stats come from `scout_reports` (see `prd-scout-leaderboard.md`) over the last 7 days for that venue, and the venue facts from `db.get_venue()`.

## Endpoint contract

`GET /api/owner?osm_id=node/123`, 200:

```json
{"venue": {"name": "Example Bar", "amenity": "bar", "borough": "Queens",
           "google_rating": 4.5, "google_review_count": 812},
 "stats": {"reports_7d": 3, "sample_reports_7d": 0, "avg_crowd_7d": 3.7, "avg_line_7d": 21.7, "last_report_minutes_ago": 12},
 "update": {"id": 2, "osm_id": "node/123", "cover_usd": 15, "dj": "DJ Nova", "offer": null,
            "is_demo": false, "created_at": "2026-12-08T01:51:32-05:00", "expires_at": "2026-12-08T07:51:32-05:00",
            "minutes_ago": 12}}
```

With no reports in 7 days: `reports_7d` is 0 and the other three stats are `null`. `update` is `null` when there is no live update. Averages are rounded to one decimal. 400 when `osm_id` is missing, 404 when unknown.

`POST /api/owner/updates`, JSON body:

```json
{"osm_id": "node/123", "cover_usd": 15, "dj": "DJ Nova", "offer": "Two for one until 11", "hours_valid": 6}
```

`cover_usd`, `dj`, `offer` are optional but at least one must be present. `hours_valid` is 1 to 12 and defaults to 6. Text is trimmed.

- 201 the stored row, same shape as `update` above.
- 400 `{"error": "Add a cover, a DJ or an offer"}`, or a field message such as `{"error": "dj can be at most 60 characters"}`.
- 404 `{"error": "Unknown venue"}`.

## Screen

`#/owner`, optional `?osm_id=`. A 560 px column. It starts with the label "Owner view", the venue name and its type and borough, and the note "No login in this class version: anyone can post an update." With no venue chosen it shows a search box (up to 6 matching venues as one-tap rows); the chosen venue is kept in the address (`?osm_id=`) and a "Change" link goes back to the search.

Four tiles: "Scout reports (7 days)", "Average crowd (1 to 5)", "Average line (min)" and "Google rating" with the review count. With no reports in 7 days the first tile shows 0, the averages show a dash, and each says "No reports yet this week".

"Post tonight's update" is a card with the cover ranges (tap the chosen one again to skip), "DJ or act" (60 characters), "Offer" (120 characters, with a live counter) and how long it stays live (3, 6 or 12 hours). "Post update" is disabled until at least one of cover, DJ or offer is filled. On success a toast says "Update is live for 6 hours" and the form clears; a server error shows under the form and keeps what was typed.

"Live now" shows the current update with the same small component the venue profile uses (cover, DJ or act, offer, how long ago, and when it ends), or says that no update is live. On the venue profile the `VenueLive` block shows that update above the scout reports, and nothing at all when there is neither.
