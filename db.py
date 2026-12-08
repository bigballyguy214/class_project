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
_cache = {"at": 0, "venues": []}


def connect():
    return psycopg.connect(os.environ["DATABASE_URL"], row_factory=dict_row, connect_timeout=15)


def all_venues():
    if time.time() - _cache["at"] > 60:
        try:
            with connect() as connection:
                rows = connection.execute(VENUE_SQL).fetchall()
        except psycopg.Error:
            if not _cache["venues"]:
                raise
            # The database hiccuped: keep serving the last good list and try again in 10 seconds
            _cache["at"] = time.time() - 50
            return _cache["venues"]
        for row in rows:
            row["google_types"] = row["google_types"].split("|") if row["google_types"] else []
            row["hours"] = json.loads(row["hours"]) if row["hours"] else None
        _cache.update(at=time.time(), venues=rows)
    return _cache["venues"]


def get_venue(osm_id):
    for venue in all_venues():
        if venue["osm_id"] == osm_id:
            return venue
    return None
