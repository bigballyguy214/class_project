"""Create the venue_real table and fill it from data/venue_real.csv.
Run from the repo root:  python3 scripts/load_venue_real.py
Uses DATABASE_URL from .env. Safe to run again: it replaces the table's rows, and touches no other table.
"""
import csv
import os
import sys

sys.path.insert(0, os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
import db

with open("data/venue_real.csv", newline="") as file:
    rows = [{key: (value if value != "" else None) for key, value in row.items()} for row in csv.DictReader(file)]
columns = list(rows[0].keys())

with db.connect() as connection:
    connection.execute(open("sql/001_venue_real.sql").read())
    connection.execute("DELETE FROM venue_real")
    with connection.cursor() as cursor:
        cursor.executemany(
            f"INSERT INTO venue_real ({', '.join(columns)}) VALUES ({', '.join(['%s'] * len(columns))})",
            [[row[column] for column in columns] for row in rows],
        )
    count = connection.execute("SELECT count(*) AS n FROM venue_real").fetchone()["n"]
print(f"venue_real now has {count} rows")
