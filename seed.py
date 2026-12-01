import json
from db import ROOT, connect, execute, initialize


VENUE_COLUMNS = [
    "osm_id",
    "name",
    "amenity",
    "lat",
    "lon",
    "addr",
    "postcode",
    "opening_hours",
    "outdoor_seating",
    "website",
]
FEATURE_COLUMNS = [
    "osm_id",
    "borough",
    "primary_genre",
    "vibe",
    "capacity_band",
    "price_tier",
    "crowd_avg_age",
    "wait_minutes",
]


def insert_rows(conn, table, columns, rows):
    sql = (
        "INSERT INTO "
        + table
        + " ("
        + ",".join(columns)
        + ") VALUES ("
        + ",".join(["%s"] * len(columns))
        + ") ON CONFLICT (osm_id) DO NOTHING"
    )
    for row in rows:
        execute(conn, sql, [row[k] for k in columns])


def seed():
    conn = connect()
    try:
        initialize(conn)
        venues = json.loads((ROOT / "data" / "venues.json").read_text())
        features = json.loads((ROOT / "data" / "venue_features.json").read_text())
        feature_rows = [{"osm_id": osm_id, **attrs} for osm_id, attrs in features.items()]
        with conn:
            insert_rows(conn, "venues", VENUE_COLUMNS, venues)
            insert_rows(conn, "venue_features", FEATURE_COLUMNS, feature_rows)
        print(
            f"Seed complete: {len(venues)} venues and {len(feature_rows)} venue_features processed."
        )
    finally:
        conn.close()


if __name__ == "__main__":
    seed()
