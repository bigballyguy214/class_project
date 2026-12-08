"""Scout reports and the leaderboard. Scouts have no login: a name is enough, and points go to that name."""
from flask import Blueprint, abort, jsonify, request

import db
import prefs

bp = Blueprint("scout", __name__)

DANCING = ("none", "some", "lots")
LINE_MINUTES = (0, 5, 10, 20, 30, 45, 60)

# One row per scout (names compared ignoring case), with their total points.
TOTALS = """
SELECT lower(scout_name) AS scout_key,
       (array_agg(scout_name ORDER BY created_at DESC))[1] AS scout_name,
       sum(points)::int AS points, count(*)::int AS reports,
       bool_and(is_demo) AS is_demo
FROM scout_reports GROUP BY lower(scout_name)
"""
AGO = "floor(extract(epoch FROM now() - created_at) / 60)::int"


def is_int(value, low, high):
    # True and False count as ints in Python, so rule them out first
    return isinstance(value, int) and not isinstance(value, bool) and low <= value <= high


def check_venue(osm_id):
    if not isinstance(osm_id, str) or not osm_id:
        abort(400, "osm_id is required")
    if not db.get_venue(osm_id):
        abort(404, "Unknown venue")


def clean_report(data):
    """Check the request body and return the values to store. Raises ValueError with a message."""
    name = data.get("scout_name")
    if not isinstance(name, str) or not 1 <= len(name.strip()) <= 24:
        raise ValueError("scout_name must be 1 to 24 characters")
    if not name.isprintable():
        raise ValueError("scout_name has characters we cannot store")
    if not is_int(data.get("crowd"), 1, 5):
        raise ValueError("crowd must be a whole number from 1 to 5")
    if data.get("dancing") not in DANCING:
        raise ValueError("dancing must be none, some or lots")
    if not is_int(data.get("line_minutes"), 0, 60) or data["line_minutes"] not in LINE_MINUTES:
        raise ValueError("line_minutes must be one of 0, 5, 10, 20, 30, 45, 60")
    cover = data.get("cover_usd")
    if cover in (None, ""):
        cover = None
    elif not is_int(cover, 0, 200):
        raise ValueError("cover_usd must be a whole number from 0 to 200")
    genre = data.get("genre")
    if genre in (None, ""):
        genre = None
    elif genre not in prefs.CHOICES["primary_genre_pref"]:
        raise ValueError("genre is not one of the genre choices")
    points = 15 if cover is not None and genre is not None else 10
    return name.strip(), data["crowd"], data["dancing"], data["line_minutes"], cover, genre, points


@bp.post("/api/reports")
def add_report():
    data = request.get_json(silent=True)
    if not isinstance(data, dict):
        abort(400, "Send a JSON body")
    try:
        name, crowd, dancing, line, cover, genre, points = clean_report(data)
    except ValueError as error:
        abort(400, str(error))
    osm_id = data.get("osm_id")
    check_venue(osm_id)
    if db.get_venue(osm_id)["closed"]:
        abort(409, "This venue is permanently closed")

    with db.connect() as connection:
        # Lock on the scout's name so a double tap cannot slip two reports past the 10-minute check
        connection.execute("SELECT pg_advisory_xact_lock(hashtext(lower(%s)))", (name,))
        recent = connection.execute(
            """SELECT 1 FROM scout_reports
               WHERE osm_id = %s AND lower(scout_name) = lower(%s) AND created_at > now() - interval '10 minutes'""",
            (osm_id, name),
        ).fetchone()
        if recent:
            abort(429, "You already reported this venue in the last 10 minutes")
        # One report per scout every 30 seconds, so a script cannot fill the leaderboard
        rushed = connection.execute(
            "SELECT 1 FROM scout_reports WHERE lower(scout_name) = lower(%s) AND created_at > now() - interval '30 seconds'",
            (name,),
        ).fetchone()
        if rushed:
            abort(429, "Give it half a minute between reports")
        report_id = connection.execute(
            """INSERT INTO scout_reports (osm_id, scout_name, crowd, dancing, line_minutes, cover_usd, genre, points)
               VALUES (%s, %s, %s, %s, %s, %s, %s, %s) RETURNING id""",
            (osm_id, name, crowd, dancing, line, cover, genre, points),
        ).fetchone()["id"]
        # Rank = 1 + the number of scouts with more points (tied scouts share a rank)
        standing = connection.execute(
            f"""SELECT points, rank FROM (
                    SELECT scout_key, points, rank() OVER (ORDER BY points DESC)::int AS rank FROM ({TOTALS}) t
                ) r WHERE scout_key = lower(%s)""",
            (name,),
        ).fetchone()
    return jsonify({"id": report_id, "points": points, "total_points": standing["points"], "rank": standing["rank"]}), 201


@bp.get("/api/reports")
def list_reports():
    osm_id = request.args.get("osm_id", "")
    check_venue(osm_id)
    with db.connect() as connection:
        rows = connection.execute(
            f"""SELECT scout_name, crowd, dancing, line_minutes, cover_usd, genre, is_demo, {AGO} AS minutes_ago
                FROM scout_reports WHERE osm_id = %s ORDER BY created_at DESC, id DESC LIMIT 5""",
            (osm_id,),
        ).fetchall()
    return jsonify(rows)


@bp.get("/api/leaderboard")
def leaderboard():
    with db.connect() as connection:
        rows = connection.execute(
            f"""SELECT rank() OVER (ORDER BY points DESC)::int AS rank, scout_name, points, reports, is_demo
                FROM ({TOTALS}) t ORDER BY points DESC, reports DESC, scout_name LIMIT 20"""
        ).fetchall()
    return jsonify(rows)
