"""Owner dashboard: what scouts reported at a venue this week, and the owner's own tonight update.

Owners are verified before they can post. A claim (name, email, role, proof) gets a secret key that stays in the
owner's browser and is sent as the X-Owner-Key header. A teammate reviews claims with scripts/review_owner_claims.py;
only a key whose claim is approved for that venue can post an update, and its updates show as verified."""
import hashlib
import hmac
import os
import re
import secrets

from flask import Blueprint, abort, jsonify, request

import db
import hours as opening_hours

bp = Blueprint("owner", __name__)

UPDATE_COLUMNS = """id, osm_id, cover_usd, dj, offer, created_at, expires_at, is_demo,
                    claim_id IS NOT NULL AS verified,
                    floor(extract(epoch FROM now() - created_at) / 60)::int AS minutes_ago"""
ROLES = ("Owner", "General manager", "Marketing or events", "Other staff")
EMAIL = re.compile(r"^[^@\s]+@[^@\s]+\.[^@\s]+$")
SCHEMA = os.path.join(os.path.dirname(__file__), "sql", "003_owner_claims.sql")
_schema_ready = False


def ensure_schema():
    """Create the claims table on first use, so a deploy works before anyone runs the SQL by hand."""
    global _schema_ready
    if not _schema_ready:
        with db.connect() as connection, open(SCHEMA) as file:
            connection.execute(file.read())
        _schema_ready = True


def key_hash(key):
    return hashlib.sha256(key.encode()).hexdigest()


def claim_for_key(osm_id):
    """The claim behind the X-Owner-Key header for this venue, or None."""
    key = request.headers.get("X-Owner-Key", "")
    if not key or len(key) > 100:
        return None
    with db.connect() as connection:
        return connection.execute(
            """SELECT id, osm_id, owner_name, status, review_note, created_at FROM owner_claims
               WHERE key_hash = %s AND osm_id = %s""",
            (key_hash(key), osm_id),
        ).fetchone()


def claim_json(claim):
    if not claim:
        return None
    return {
        "id": claim["id"], "owner_name": claim["owner_name"], "status": claim["status"],
        "review_note": claim["review_note"], "created_at": claim["created_at"].isoformat(),
    }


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
    ensure_schema()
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
        regulars = connection.execute(
            "SELECT weekday, note FROM owner_regulars WHERE osm_id = %s", (osm_id,)
        ).fetchall()
    keys = ("name", "amenity", "borough", "google_rating", "google_review_count")
    return jsonify({
        "venue": {key: venue[key] for key in keys}, "stats": stats, "update": as_json(update),
        "claim": claim_json(claim_for_key(osm_id)),  # this browser's claim on the venue, if any
        "regulars": {row["weekday"]: row["note"] for row in regulars},
        "tonight_day": opening_hours.tonight_day(),
    })


@bp.post("/api/owner/claims")
def add_claim():
    """Ask to be verified as this venue's owner. Answers with the secret key, shown once; it starts as pending."""
    data = request.get_json(silent=True)
    if not isinstance(data, dict):
        abort(400, "Send a JSON body")
    osm_id = data.get("osm_id")
    known_venue(osm_id)
    name = text_field(data, "owner_name", 60)
    email = text_field(data, "email", 120)
    role = data.get("role")
    proof = text_field(data, "proof", 300)
    if not name:
        abort(400, "Add your name")
    if not email or not EMAIL.match(email):
        abort(400, "Add an email we can reach you at")
    if role not in ROLES:
        abort(400, "Pick your role")
    if not proof or len(proof) < 10:
        abort(400, "Tell us how we can check you work there (at least 10 characters)")
    ensure_schema()
    key = secrets.token_urlsafe(24)
    with db.connect() as connection:
        open_claims = connection.execute(
            "SELECT count(*)::int AS n FROM owner_claims WHERE osm_id = %s AND status = 'pending'", (osm_id,)
        ).fetchone()["n"]
        if open_claims >= 5:
            abort(429, "This venue already has several claims waiting. Try again after they are reviewed.")
        claim = connection.execute(
            """INSERT INTO owner_claims (osm_id, owner_name, email, role, proof, key_hash)
               VALUES (%s, %s, %s, %s, %s, %s)
               RETURNING id, osm_id, owner_name, status, review_note, created_at""",
            (osm_id, name, email.lower(), role, proof, key_hash(key)),
        ).fetchone()
    return jsonify({"key": key, "claim": claim_json(claim)}), 201


@bp.post("/api/owner/updates")
def add_update():
    data = request.get_json(silent=True)
    if not isinstance(data, dict):
        abort(400, "Send a JSON body")
    osm_id = data.get("osm_id")
    known_venue(osm_id)
    ensure_schema()
    claim = claim_for_key(osm_id)
    if not claim or claim["status"] != "approved":
        abort(403, "Only a verified owner of this venue can post updates")
    cover = whole_number(data, "cover_usd", 0, 200)
    dj = text_field(data, "dj", 60)
    offer = text_field(data, "offer", 120)
    hours_valid = whole_number(data, "hours_valid", 1, 12, default=6)
    if cover is None and dj is None and offer is None:
        abort(400, "Add a cover, a DJ or an offer")
    with db.connect() as connection:
        row = connection.execute(
            f"""INSERT INTO owner_updates (osm_id, cover_usd, dj, offer, expires_at, claim_id)
                VALUES (%s, %s, %s, %s, now() + %s * interval '1 hour', %s) RETURNING {UPDATE_COLUMNS}""",
            (osm_id, cover, dj, offer, hours_valid, claim["id"]),
        ).fetchone()
    return jsonify(as_json(row)), 201


def verified_claim(osm_id):
    claim = claim_for_key(osm_id)
    if not claim or claim["status"] != "approved":
        abort(403, "Only a verified owner of this venue can do this")
    return claim


@bp.post("/api/owner/regulars")
def set_regular():
    """Set (or with an empty note, remove) the venue's regular for one weekday."""
    data = request.get_json(silent=True)
    if not isinstance(data, dict):
        abort(400, "Send a JSON body")
    osm_id = data.get("osm_id")
    known_venue(osm_id)
    ensure_schema()
    claim = verified_claim(osm_id)
    weekday = data.get("weekday")
    if weekday not in opening_hours.DAYS:
        abort(400, "weekday must be monday to sunday")
    note = text_field(data, "note", 120)
    with db.connect() as connection:
        if note is None:
            connection.execute("DELETE FROM owner_regulars WHERE osm_id = %s AND weekday = %s", (osm_id, weekday))
        else:
            connection.execute(
                """INSERT INTO owner_regulars (osm_id, weekday, note, claim_id) VALUES (%s, %s, %s, %s)
                   ON CONFLICT (osm_id, weekday) DO UPDATE SET note = EXCLUDED.note, claim_id = EXCLUDED.claim_id,
                   updated_at = now()""",
                (osm_id, weekday, note, claim["id"]),
            )
        rows = connection.execute("SELECT weekday, note FROM owner_regulars WHERE osm_id = %s", (osm_id,)).fetchall()
    return jsonify({row["weekday"]: row["note"] for row in rows})


# Claim review for the team. Set ADMIN_KEY on the app service to turn it on; without it these answer 404.
def check_admin():
    expected = os.environ.get("ADMIN_KEY", "")
    if not expected:
        abort(404)
    given = request.headers.get("X-Admin-Key", "")
    if not hmac.compare_digest(given.encode(), expected.encode()):
        abort(403, "Wrong team key")


@bp.get("/api/admin/claims")
def list_claims():
    check_admin()
    ensure_schema()
    status = request.args.get("status") or "pending"
    if status not in ("pending", "approved", "rejected"):
        abort(400, "Invalid status")
    with db.connect() as connection:
        rows = connection.execute(
            """SELECT id, osm_id, owner_name, email, role, proof, status, review_note, created_at
               FROM owner_claims WHERE status = %s ORDER BY created_at DESC LIMIT 100""",
            (status,),
        ).fetchall()
    for row in rows:
        venue = db.get_venue(row["osm_id"])
        row["venue_name"] = venue["name"] if venue else row["osm_id"]
        row["created_at"] = row["created_at"].isoformat()
    return jsonify(rows)


@bp.post("/api/admin/claims/<int:claim_id>")
def review_claim(claim_id):
    check_admin()
    ensure_schema()
    data = request.get_json(silent=True)
    if not isinstance(data, dict) or data.get("status") not in ("approved", "rejected"):
        abort(400, "status must be approved or rejected")
    note = text_field(data, "note", 200)
    with db.connect() as connection:
        row = connection.execute(
            """UPDATE owner_claims SET status = %s, review_note = %s, reviewed_at = now()
               WHERE id = %s RETURNING id, status""",
            (data["status"], note, claim_id),
        ).fetchone()
    if not row:
        abort(404, "No such claim")
    return jsonify(row)
