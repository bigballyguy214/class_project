"""Test setup: a throwaway Postgres database filled from data/venue_real.csv.

Set TEST_DATABASE_URL to an empty local database, for example
  TEST_DATABASE_URL=postgresql://postgres@localhost:5432/test python3 -m pytest
The tests create tables and write rows, so they refuse any database that is not on this machine.
Without TEST_DATABASE_URL only the model tests run."""
import csv
import os
import runpy
import sys
from urllib.parse import urlparse

import pytest

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
sys.path.insert(0, ROOT)
TEST_URL = os.environ.get("TEST_DATABASE_URL", "")
LOCAL_HOSTS = {"localhost", "127.0.0.1", "::1", ""}

if TEST_URL:
    if urlparse(TEST_URL).hostname not in LOCAL_HOSTS:
        raise SystemExit("TEST_DATABASE_URL must point at a database on this machine")
    os.environ["DATABASE_URL"] = TEST_URL  # set before db.py reads .env, which never overrides it


def borough_of(address):
    for borough in ("Brooklyn", "Queens", "Bronx", "Staten Island"):
        if borough in address:
            return borough
    return "Manhattan"


@pytest.fixture(scope="session")
def client():
    if not TEST_URL:
        pytest.skip("Set TEST_DATABASE_URL to run the API tests")
    os.chdir(ROOT)
    import db
    from app import app

    rows = list(csv.DictReader(open(os.path.join(ROOT, "data", "venue_real.csv"))))
    with db.connect() as connection:
        connection.execute("DROP TABLE IF EXISTS owner_regulars, owner_updates, owner_claims, scout_reports, "
                           "venue_real, venue_features, venues CASCADE")
        # Stand-ins for the two original tables, which only exist on the class database.
        connection.execute("CREATE TABLE venues (osm_id text PRIMARY KEY, name text, amenity text, lat float, "
                           "lon float, website text, addr text)")
        connection.execute("CREATE TABLE venue_features (osm_id text PRIMARY KEY, borough text)")
        for index, row in enumerate(rows):
            connection.execute(
                "INSERT INTO venues VALUES (%s, %s, %s, %s, %s, NULL, %s)",
                (row["osm_id"], row["google_title"] or f"Venue {index}", ("bar", "pub", "nightclub")[index % 3],
                 40.70 + (index % 40) * 0.003, -74.00 + (index % 25) * 0.004, row["address"]),
            )
            connection.execute("INSERT INTO venue_features VALUES (%s, %s)", (row["osm_id"], borough_of(row["address"])))
    for script in ("load_venue_real.py", "create_scout_tables.py"):
        runpy.run_path(os.path.join(ROOT, "scripts", script), run_name="__main__")
    db._cache["at"] = 0
    app.testing = True
    return app.test_client()
