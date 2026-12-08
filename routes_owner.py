"""Owner dashboard: what scouts reported at a venue this week, and the owner's own tonight update.
There is no login in this version, so anyone with the venue id can post an update."""
from flask import Blueprint, abort, jsonify, request

import db

bp = Blueprint("owner", __name__)

UPDATE_COLUMNS = """id, osm_id, cover_usd, dj, offer, created_at, expires_at, is_demo,
                    floor(extract(epoch FROM now() - created_at) / 60)::int AS minutes_ago"""


def known_venue(osm_id):
    if not isinstance(osm_id, str) or not osm_id:
        abort(400, "osm_id is required")
    venue = db.get_venue(osm_id)
    if not venue:
        abort(404, "Unknown venue")
    return venue


def as_json(row):
    """Dates become ISO text so the frontend can read them."""
    if row:
        row["created_at"] = row["created_at"].isoformat()
        row["expires_at"] = row["expires_at"].isoformat()
    return row


def text_field(data, name, longest):
    """Trimmed text, or None when missing or empty. 400 if it is not text or too long."""
    value = data.get(name)
    if value is None:
        return None
    if not isinstance(value, str):
        abort(400, f"{name} must be text")
    value = value.strip()
    if len(value) > longest:
        abort(400, f"{name} can be at most {longest} characters")
    if not value.isprintable():
        abort(400, f"{name} has characters we cannot store")
    return value or None


def whole_number(data, name, low, high, default=None):
    value = data.get(name)
    if value is None or value == "":
        return default
    if not isinstance(value, int) or isinstance(value, bool) or not low <= value <= high:
        abort(400, f"{name} must be a whole number from {low} to {high}")
    return value


@bp.get("/api/owner")
def owner():
    osm_id = request.args.get("osm_id", "")
    venue = known_venue(osm_id)
    with db.connect() as connection:
        stats = connection.execute(
            """SELECT count(*)::int AS reports_7d,
                      count(*) FILTER (WHERE is_demo)::int AS sample_reports_7d,
                      round(avg(crowd), 1)::float AS avg_crowd_7d,
                      round(avg(line_minutes), 1)::float AS avg_line_7d,
                      floor(extract(epoch FROM now() - max(created_at)) / 60)::int AS last_report_minutes_ago
               FROM scout_reports WHERE osm_id = %s AND created_at > now() - interval '7 days'""",
            (osm_id,),
        ).fetchone()
        update = connection.execute(
            f"""SELECT {UPDATE_COLUMNS} FROM owner_updates
                WHERE osm_id = %s AND expires_at > now() ORDER BY created_at DESC, id DESC LIMIT 1""",
            (osm_id,),
        ).fetchone()
    keys = ("name", "amenity", "borough", "google_rating", "google_review_count")
    return jsonify({"venue": {key: venue[key] for key in keys}, "stats": stats, "update": as_json(update)})


@bp.post("/api/owner/updates")
def add_update():
    data = request.get_json(silent=True)
    if not isinstance(data, dict):
        abort(400, "Send a JSON body")
    osm_id = data.get("osm_id")
    known_venue(osm_id)
    cover = whole_number(data, "cover_usd", 0, 200)
    dj = text_field(data, "dj", 60)
    offer = text_field(data, "offer", 120)
    hours = whole_number(data, "hours_valid", 1, 12, default=6)
    if cover is None and dj is None and offer is None:
        abort(400, "Add a cover, a DJ or an offer")
    with db.connect() as connection:
        row = connection.execute(
            f"""INSERT INTO owner_updates (osm_id, cover_usd, dj, offer, expires_at)
                VALUES (%s, %s, %s, %s, now() + %s * interval '1 hour') RETURNING {UPDATE_COLUMNS}""",
            (osm_id, cover, dj, offer, hours),
        ).fetchone()
    return jsonify(as_json(row)), 201
