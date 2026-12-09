"""Database access. Venues change rarely, so the joined venue list is kept in memory for a minute."""
import json
import os
import time

import psycopg
from dotenv import load_dotenv
from psycopg.rows import dict_row

load_dotenv()

# Venue facts come from venue_real (real Google data). A fact is None when we have no real value for it.
VENUE_SQL = """
SELECT v.osm_id, v.name, v.amenity, v.lat, v.lon, v.website, f.borough,
       COALESCE(r.address, NULLIF(v.addr, '')) AS address,
       r.primary_genre, r.vibe, r.capacity_band, r.crowd_age_band,
       r.price_tier_real AS price_tier, r.price_pp_usd, r.wait_min AS wait_minutes, r.noise_level,
       r.google_rating, r.google_review_count, r.google_types, r.google_place_id, r.hours,
       COALESCE(r.permanently_closed, false) AS closed
FROM venues v
JOIN venue_features f USING (osm_id)
LEFT JOIN venue_real r USING (osm_id)
"""
# What scouts reported: the last 2 hours (line, crowd) and the last 30 days (which music they hear).
# Sample rows (is_demo) are left out, so made-up reports never change a real ranking.
SCOUT_SQL = """
SELECT osm_id,
       count(*) FILTER (WHERE created_at > now() - interval '2 hours')::int AS live_reports,
       round(avg(line_minutes) FILTER (WHERE created_at > now() - interval '2 hours'))::int AS live_line,
       round(avg(crowd) FILTER (WHERE created_at > now() - interval '2 hours'), 1)::float AS live_crowd,
       floor(extract(epoch FROM now() - max(created_at) FILTER (WHERE created_at > now() - interval '2 hours')) / 60)::int
           AS live_minutes_ago,
       mode() WITHIN GROUP (ORDER BY genre) FILTER (WHERE genre IS NOT NULL) AS scout_genre,
       count(genre)::int AS genre_reports
FROM scout_reports
WHERE NOT is_demo AND created_at > now() - interval '30 days'
GROUP BY osm_id
"""
GENRE_FROM_SCOUTS_AT = 2  # reports naming a genre before it fills in a venue's missing music
_cache = {"at": 0, "venues": []}


def connect():
    return psycopg.connect(os.environ["DATABASE_URL"], row_factory=dict_row, connect_timeout=15)


def all_venues():
    if time.time() - _cache["at"] > 60:
        try:
            with connect() as connection:
                rows = connection.execute(VENUE_SQL).fetchall()
                scouted = scout_summary(connection)
        except psycopg.Error:
            if not _cache["venues"]:
                raise
            # The database hiccuped: keep serving the last good list and try again in 10 seconds
            _cache["at"] = time.time() - 50
            return _cache["venues"]
        for row in rows:
            row["google_types"] = row["google_types"].split("|") if row["google_types"] else []
            row["hours"] = json.loads(row["hours"]) if row["hours"] else None
            add_scouting(row, scouted.get(row["osm_id"]))
        _cache.update(at=time.time(), venues=rows)
    return _cache["venues"]


def scout_summary(connection):
    """Scout totals per venue. Empty if the scout table is missing (a fresh database before setup)."""
    try:
        with connection.transaction():
            return {row["osm_id"]: row for row in connection.execute(SCOUT_SQL).fetchall()}
    except psycopg.errors.UndefinedTable:
        return {}


def add_scouting(venue, scouted):
    """Live line and crowd from the last 2 hours, and music from scouts when Google reviews named none."""
    venue["genre_source"] = "reviews" if venue["primary_genre"] else None
    venue["live"] = None
    if not scouted:
        return
    if scouted["live_reports"]:
        venue["live"] = {
            "reports": scouted["live_reports"], "line_minutes": scouted["live_line"],
            "crowd": scouted["live_crowd"], "minutes_ago": scouted["live_minutes_ago"],
        }
    if not venue["primary_genre"] and scouted["genre_reports"] >= GENRE_FROM_SCOUTS_AT:
        venue["primary_genre"] = scouted["scout_genre"]
        venue["genre_source"] = "scouts"


def get_venue(osm_id):
    for venue in all_venues():
        if venue["osm_id"] == osm_id:
            return venue
    return None
