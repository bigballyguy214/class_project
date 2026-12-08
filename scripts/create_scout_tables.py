"""Create the scout_reports and owner_updates tables.
Run from the repo root:  python3 scripts/create_scout_tables.py
Uses DATABASE_URL from .env. Safe to run again: it only creates what is missing.
"""
import os
import sys

sys.path.insert(0, os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
import db

with db.connect() as connection:
    connection.execute(open("sql/002_scout_owner.sql").read())
print("scout_reports and owner_updates are ready")
