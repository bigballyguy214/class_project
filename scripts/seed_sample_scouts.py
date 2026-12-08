"""Fill scout_reports and owner_updates with SAMPLE rows so every screen has something to show.
Run from the repo root:  python3 scripts/seed_sample_scouts.py
Uses DATABASE_URL from .env. Sample rows have is_demo = true and the app labels them "Sample".
Safe to run again: it deletes the old sample rows first and never touches real rows.
Same random seed every time, so the reports are the same apart from their timestamps.
"""
import os
import random
import sys
from datetime import timedelta

sys.path.insert(0, os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
import db

rng = random.Random(42)

# Scouts and how busy each one is. The uneven weights give the leaderboard a real spread.
SCOUTS = {
    "Maya R.": 10, "Jordan K.": 8, "Priya S.": 7, "Marcus T.": 5, "Elena V.": 4, "Sam O.": 3,
    "Chloe B.": 2.5, "Devon W.": 2, "Aisha M.": 1.5, "Luca F.": 1, "Nina H.": 0.7, "Theo L.": 0.4,
}
TOTAL_REPORTS = 150
LINE_MINUTES = (0, 5, 10, 20, 30, 45, 60)

# How many venues to take per vibe and borough, from the best-reviewed ones.
QUOTAS = [
    ("High-energy dance floor", "Manhattan", 8), ("High-energy dance floor", "Brooklyn", 6),
    ("High-energy dance floor", "Queens", 2),
    ("Live music/performance", "Manhattan", 6), ("Live music/performance", "Brooklyn", 4),
    ("Chill lounge", "Manhattan", 8), ("Chill lounge", "Brooklyn", 4), ("Chill lounge", "Queens", 3),
    (None, "Manhattan", 2), (None, "Brooklyn", 1), (None, "Queens", 1),
]
# Per vibe: typical crowd (1 to 5), and the weights for dancing none / some / lots.
LOOK = {
    "High-energy dance floor": (4.1, (5, 35, 60)),
    "Live music/performance": (3.3, (50, 40, 10)),
    "Chill lounge": (2.4, (70, 28, 2)),
    None: (2.8, (55, 40, 5)),
}
# Owner updates by kind of venue: (DJ or act, offer). Acts are described, not named, so nobody real is mentioned.
UPDATES = {
    "High-energy dance floor": [
        ("Resident DJ, house and disco from 10", "Free entry before 11"),
        ("Guest DJ, open format", "$8 margaritas until 10"),
        ("DJ set, Latin and reggaeton", "Two for one drafts until 11"),
        ("Live DJ, throwbacks all night", None),
    ],
    "Live music/performance": [
        ("Live band, doors at 8", "$7 pints until 9"),
        ("Open mic starts at 8", "$6 well drinks until midnight"),
        ("Live jazz trio at 9", None),
    ],
    None: [
        ("Vinyl night, soul and funk", "Half off appetizers at the bar"),
        (None, "Two for one happy hour until 8"),
        ("Acoustic duo from 9", "Two for one pints until 9"),
        (None, "$5 beer and a shot until 9"),
    ],
}


def pick_venues():
    """About 45 open, well-reviewed venues covering different vibes and boroughs."""
    pool = [v for v in db.all_venues() if not v["closed"] and v["google_rating"] and (v["google_review_count"] or 0) >= 300]
    pool.sort(key=lambda v: (-v["google_review_count"], v["osm_id"]))
    chosen = []
    for vibe, borough, count in QUOTAS:
        group = [v for v in pool if v["vibe"] == vibe and v["borough"] == borough and v["google_rating"] >= 4.0]
        chosen += rng.sample(group[: count * 4], min(count, len(group)))
    return chosen


def clamp(value, low, high):
    return max(low, min(high, value))


def nearest_line(minutes):
    return min(LINE_MINUTES, key=lambda option: abs(option - minutes))


def make_report(venue, feel):
    """One believable report for this venue. `feel` holds the venue's usual crowd and cover."""
    crowd = clamp(round(rng.gauss(feel["crowd"], 0.7)), 1, 5)
    dancing = rng.choices(["none", "some", "lots"], LOOK[venue["vibe"]][1])[0]
    if venue["wait_minutes"] is not None:
        line = nearest_line(venue["wait_minutes"] + rng.gauss(0, 5))
    elif venue["vibe"] == "High-energy dance floor":
        line = rng.choices(LINE_MINUTES, (3, 3, 3, 3, 2, 1, 0))[0]
    else:
        line = rng.choices(LINE_MINUTES, (8, 3, 1, 0, 0, 0, 0))[0]
    if crowd == 1:
        line = 0
    cover = feel["cover"] if rng.random() < 0.75 else rng.choice([None, 0])
    genre = venue["primary_genre"] if venue["primary_genre"] and rng.random() < 0.8 else None
    points = 15 if cover is not None and genre is not None else 10
    return crowd, dancing, line, cover, genre, points


def hours_ago(local_now, newest, oldest):
    """A random time between `newest` and `oldest` hours ago, mostly in the evening (New York time)."""
    evening = {18: 0.5, 19: 0.5, 20: 1, 21: 1, 22: 1, 23: 1, 0: 1, 1: 0.7, 2: 0.4}
    while True:
        hours = rng.uniform(newest, oldest)
        hour_of_day = (local_now - timedelta(hours=hours)).hour
        if rng.random() < evening.get(hour_of_day, 0.05):
            return hours


with db.connect() as connection:
    connection.execute("DELETE FROM scout_reports WHERE is_demo")
    connection.execute("DELETE FROM owner_updates WHERE is_demo")
    # New York clock time on the database, so "evening" means evening in the city
    local_now = connection.execute("SELECT now() AT TIME ZONE 'America/New_York' AS local").fetchone()["local"]

    venues = pick_venues()
    feels = {}
    for venue in venues:
        typical_crowd = LOOK[venue["vibe"]][0]
        dance = venue["vibe"] == "High-energy dance floor"
        cover = rng.choices([0, 5, 15, 25], (50, 15, 25, 10) if dance else (92, 8, 0, 0))[0]
        feels[venue["osm_id"]] = {"crowd": typical_crowd + rng.uniform(-0.4, 0.4), "cover": cover}

    # Every venue gets 2 reports, the rest go to busier (dance, music) venues more often
    venue_for_report = [v for v in venues for _ in range(2)]
    busy_weight = {"High-energy dance floor": 5, "Live music/performance": 3, "Chill lounge": 2.5}
    extra = TOTAL_REPORTS - len(venue_for_report)
    venue_for_report += rng.choices(venues, [busy_weight.get(v["vibe"], 2) for v in venues], k=extra)
    rng.shuffle(venue_for_report)

    # The first 12 reports give every scout at least one; after that scouts are picked by weight
    names = list(SCOUTS)
    scout_for_report = names + rng.choices(names, list(SCOUTS.values()), k=TOTAL_REPORTS - len(names))
    rng.shuffle(scout_for_report)

    # 25 reports in the last 3 hours, the rest over the last 6 days
    hours = [hours_ago(local_now, 0.05, 3) for _ in range(25)]
    hours += [hours_ago(local_now, 3, 144) for _ in range(TOTAL_REPORTS - 25)]

    earlier = {}  # (scout, venue) -> hours of that scout's reports there, for the 10-minute rule
    inserted = 0
    for venue, scout, hours_back in zip(venue_for_report, scout_for_report, hours):
        times = earlier.setdefault((scout, venue["osm_id"]), [])
        if any(abs(hours_back - other) < 1 / 6 for other in times):
            continue  # the app would not allow two reports at one venue within 10 minutes
        times.append(hours_back)
        crowd, dancing, line, cover, genre, points = make_report(venue, feels[venue["osm_id"]])
        connection.execute(
            """INSERT INTO scout_reports (osm_id, scout_name, crowd, dancing, line_minutes, cover_usd, genre,
                                          points, created_at, is_demo)
               VALUES (%s, %s, %s, %s, %s, %s, %s, %s, now() - %s * interval '1 hour', true)""",
            (venue["osm_id"], scout, crowd, dancing, line, cover, genre, points, hours_back),
        )
        inserted += 1

    # Owner updates on the 8 best-reviewed venues of the chosen set, live for three more days
    famous = sorted(venues, key=lambda v: -v["google_review_count"])[:8]
    updates = 0
    used = []  # so two venues do not get the same update
    for venue in famous:
        dance = venue["vibe"] == "High-energy dance floor"
        options = [u for u in UPDATES.get(venue["vibe"], UPDATES[None]) if u not in used] or UPDATES[None]
        dj, offer = rng.choice(options)
        used.append((dj, offer))
        cover = feels[venue["osm_id"]]["cover"] if dance else None
        connection.execute(
            """INSERT INTO owner_updates (osm_id, cover_usd, dj, offer, created_at, expires_at, is_demo)
               VALUES (%s, %s, %s, %s, now() - %s * interval '1 hour', now() + interval '3 days', true)""",
            (venue["osm_id"], cover, dj, offer, rng.uniform(0.3, 3)),
        )
        updates += 1

print(f"Inserted {inserted} sample reports and {updates} sample owner updates")
