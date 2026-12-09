"""The model endpoint (same path as v1) and the venue profile."""
from flask import Blueprint, abort, jsonify, request

import db
import hours
import model
import prefs
import routes_photos

bp = Blueprint("tonight", __name__)

CARD_FIELDS = (
    "osm_id", "name", "amenity", "borough", "primary_genre", "vibe", "capacity_band",
    "price_tier", "wait_minutes", "google_rating", "google_review_count", "price_pp_usd", "noise_level",
    "google_place_id", "lat", "lon",
)


def card(venue, user, day):
    """One venue as the frontend shows it in a list. Scores are filled in when we know the user.
    `day` is tonight's weekday (hours.tonight_day()), used for "Open until 2 AM" or "Closed tonight"."""
    item = {field: venue[field] for field in CARD_FIELDS}
    item["open_tonight"], item["tonight_hours"] = hours.tonight(venue, day)
    match = model.score_venue(venue, user) if user else None
    item["score"] = match["score"] if match else None
    item["rank"] = match["rank"] if match else None  # uncapped score, for sorting
    item["recommend"] = ("yes" if match["recommend"] else "no") if match else None
    item["fits"] = match["fits"] if match else None
    item["reasons"] = match["reasons"] if match else None
    item["distance_km"] = match["distance_km"] if match else None
    return item


@bp.get("/venues")
@bp.get("/api/venues")
def venues():
    user = prefs.user_from_request()
    day = hours.tonight_day()
    ranked = [card(venue, user, day) for venue in db.all_venues() if not venue["closed"]]
    ranked.sort(key=lambda item: item["rank"], reverse=True)
    if request.args.get("fit") == "1":
        # Tonight's pick: never a venue we know is closed tonight (no hours on file is allowed),
        # then keep only venues that fit the user's picks, unless none do
        ranked = [item for item in ranked if item["open_tonight"] is not False] or ranked
        ranked = [item for item in ranked if item["fits"]] or ranked
    limit = request.args.get("limit")
    if limit is None or limit == "":
        return jsonify(ranked)
    if not limit.isdigit() or int(limit) < 1:
        abort(400, "limit must be a whole number of at least 1")
    return jsonify(ranked[:int(limit)])


@bp.get("/api/venue")
def venue():
    found = db.get_venue(request.args.get("osm_id", ""))
    if not found:
        abort(404, "Unknown venue")
    user = prefs.optional_user()
    day = hours.tonight_day()
    is_open, label = hours.tonight(found, day)
    return jsonify({
        "venue": found,
        "match": model.score_venue(found, user) if user else None,
        "tonight": {"day": day, "open": is_open, "label": label},
    })


@bp.get("/api/choices")
def choices():
    venues = db.all_venues()
    return jsonify({
        **prefs.CHOICES,
        "boroughs": sorted({venue["borough"] for venue in venues}),
        "amenities": sorted({venue["amenity"] for venue in venues}),
        "priorities": list(prefs.PRIORITIES),
        "priority_levels": list(prefs.PRIORITY_LEVELS),
        "photos": bool(routes_photos.api_key()),
        "model_version": model.MODEL_VERSION,
    })
