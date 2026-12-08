# PRD: Scout reports and leaderboard

## Problem

Nothing in the data tells you what a venue is like right now: how full it is, how long the line is, whether the cover changed. The model only knows typical nights. People out tonight can see this in seconds, but there is no place to share it, and no reason to bother.

## User

Two people. The scout is someone standing at or near a venue who can say how busy it is in under 20 seconds. The reader is someone deciding where to go and wants the latest word from people who are actually there.

## Acceptance criteria

1. A scout picks a venue, enters a name (1 to 24 characters), rates the crowd from 1 to 5, says whether people are dancing (none, some, lots) and picks the line length (0, 5, 10, 20, 30, 45 or 60 minutes). Cover and music genre are optional.
2. After sending, the scout sees the points just earned, their total points and their rank. A report earns 10 points, or 15 when both cover and genre are filled in.
3. Every field is checked. A wrong value shows a clear message and nothing is stored.
4. The same scout cannot report the same venue twice within 10 minutes. The scout sees a message saying so. Names are compared ignoring upper and lower case, so "Dev" and "dev" are the same scout.
5. A venue profile shows the 5 newest scout reports for that venue with how long ago each was made ("12 min ago"). A venue with no reports says so.
6. The leaderboard lists the top 20 scouts, all time, with rank, name, points and number of reports. Scouts with the same points share a rank.
7. The scout screen remembers the scout's name on that phone so it does not have to be typed again.
8. Loading, empty and error states are visible. No sample data is shown as real: an empty leaderboard says that nobody has reported yet.
9. Sample rows carry a Sample tag wherever they appear.

## Sample data

So classmates can see the features in use, `scripts/seed_sample_scouts.py` adds about 12 sample scouts and 150 reports on about 45 venues, marked `is_demo = true`. They count in rankings like anyone else's. The API returns `is_demo` on each report, and on each leaderboard row when all of that scout's reports are sample. The screens show a quiet "Sample" tag on those rows, and the leaderboard adds one line saying sample scouts are shown. Run the script again to refresh the timestamps (it replaces its own rows only). To remove everything: `DELETE FROM scout_reports WHERE is_demo;`. Reports sent through the app are never sample, and the POST endpoint ignores any `is_demo` in the request.

## Data needed

Table `scout_reports` (created by `sql/002_scout_owner.sql`):

| Column | Meaning |
|---|---|
| `id` | serial primary key |
| `osm_id` | venue id, for example `node/123456` |
| `scout_name` | trimmed name as typed |
| `crowd` | 1 to 5 |
| `dancing` | `none`, `some` or `lots` |
| `line_minutes` | 0, 5, 10, 20, 30, 45 or 60 |
| `cover_usd` | optional whole dollars, 0 to 200 |
| `genre` | optional, one of the genre choices |
| `points` | 10 or 15, stored so the leaderboard is a plain sum |
| `created_at` | timestamp, default now |
| `is_demo` | true for sample rows added by the seed script, default false |

Indexes: `(osm_id, created_at)` for the newest reports, `(scout_name)` for totals and the 10-minute check.

There is no login. A scout is just a name, so anyone can use any name; the screen does not claim otherwise. A scout's total is the sum of the points of all reports whose name matches ignoring case, and the leaderboard shows the spelling of their newest report.

## Endpoint contract

`POST /api/reports`, JSON body:

```json
{"osm_id": "node/123", "scout_name": "Dev", "crowd": 4, "dancing": "lots",
 "line_minutes": 20, "cover_usd": 20, "genre": "House/Techno"}
```

`cover_usd` and `genre` may be left out or `null` (an empty string counts as missing). Numbers must be real JSON whole numbers: `"4"`, `4.5` and `true` are rejected.

Responses:

- 201 `{"id": 7, "points": 15, "total_points": 40, "rank": 2}`. `rank` is 1 plus the number of scouts with more points, after this report is counted.
- 400 `{"error": "crowd must be a whole number from 1 to 5"}` (or any other field message, "osm_id is required", "Send a JSON body").
- 404 `{"error": "Unknown venue"}`.
- 429 `{"error": "You already reported this venue in the last 10 minutes"}`.

`GET /api/reports?osm_id=node/123`, 200, the 5 newest reports, newest first:

```json
[{"scout_name": "Dev", "crowd": 4, "dancing": "lots", "line_minutes": 20,
  "cover_usd": 20, "genre": "House/Techno", "is_demo": false, "minutes_ago": 12}]
```

`[]` when there are none. 400 when `osm_id` is missing, 404 when it is unknown.

`GET /api/leaderboard`, 200, top 20 scouts, all time:

```json
[{"rank": 1, "scout_name": "Dev", "points": 40, "reports": 3, "is_demo": false}]
```

`[]` when nobody has reported.

## Screen

**Scout (`#/scout`, optional `?osm_id=`).** One column, 560 px wide on desktop. Top to bottom: the venue (taken from `?osm_id=`, or a search box that shows up to 6 matching venues as one-tap rows, with a "Change" link once one is chosen), the scout name (remembered on the phone, 1 to 24 characters), then segmented answers: crowd 1 to 5 with "Empty" and "Packed" at the ends, dancing (None, Some, Lots), line (None, Under 10, 10 to 30, 30+ minutes) and the optional cover (Free, Under $10, $10 to $20, $20+; tap the chosen one again to skip). Music is an optional row of chips. The "Submit report" button is pinned above the tab bar, stays disabled until venue, name, crowd, dancing and line are set, and shows the points it will earn ("+10 pts", or "+15 pts" when cover and music are both filled).

The four line answers are sent as 0, 5, 20 and 45 minutes, and the four cover answers as 0, 5, 15 and 25 dollars, so the report always stores one number from inside the chosen range.

After sending, the form is replaced by a confirmation: "+15 points", the total, "You're #4", and the buttons "Scout another" and "See leaderboard". If the same venue was reported in the last 10 minutes the server's message is shown kindly and nothing is stored. Any other error keeps the answers and offers "Try again".

**Leaderboard (`#/ranks`).** "Top scouts", all time only. Each row has the rank number (the top three in the accent colour, no medals), an initial in a circle, the name, the report count and the points. The row whose name matches the name saved on this phone (ignoring case) is highlighted and marked "(you)". With no reports it says "No reports yet. Be the first scout." with a button to the Scout screen. A quiet "Own a venue?" link at the bottom goes to the owner screen.

**Venue profile.** The `VenueLive` block shows the 5 newest scout reports ("Crowd 3 of 5 · Some dancing · Line about 20 min", with how long ago). It draws nothing when there are no reports.
