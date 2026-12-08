"""Browse and search: filter, sort and page the venue list. Filtering happens in Python on the cached venues."""
from flask import Blueprint, abort, jsonify, request

import db
import hours
import model
import prefs

bp = Blueprint("browse", __name__)

CARD_FIELDS = (
    "osm_id", "name", "amenity", "borough", "primary_genre", "vibe", "capacity_band",
    "price_tier", "wait_minutes", "google_rating", "google_review_count", "price_pp_usd",
)
SORTS = ("match", "rating", "name")


def number_arg(name, default, low, high):
    """Read an integer query parameter; 400 if it is not a whole number in range."""
    text = request.args.get(name)
    if text is None or text == "":
        return default
    try:
        value = int(text)
    except ValueError:
        abort(400, f"{name} must be a whole number")
    if not low <= value <= high:
        abort(400, f"{name} must be between {low} and {high}")
    return value


def read_filters(venues):
    """Collect the filters from the query string and reject values that can never match."""
    filters = {}
    allowed = {
        "genre": ("primary_genre", prefs.CHOICES["primary_genre_pref"]),
        "vibe": ("vibe", prefs.CHOICES["preferred_vibe"]),
        "borough": ("borough", sorted({v["borough"] for v in venues})),
        "amenity": ("amenity", sorted({v["amenity"] for v in venues})),
    }
    for param, (key, choices) in allowed.items():
        value = request.args.get(param)
        if value:
            if value not in choices:
                abort(400, f"Invalid {param}")
            filters[key] = value
    price = number_arg("price", None, 1, 4)
    if price:
        filters["price_tier"] = price
    if request.args.get("open") not in (None, "", "1"):
        abort(400, "Invalid open")
    return filters


def rating_order(item):
    """Best Google rating first; venues with no rating go last; ties go to more reviews."""
    rating = item["google_rating"]
    return (rating is None, -(rating or 0), -(item["google_review_count"] or 0), item["name"].lower())


@bp.get("/api/browse")
def browse():
    venues = db.all_venues()
    filters = read_filters(venues)
    q = request.args.get("q", "").strip().lower()
    if q and len(q) < 2:
        abort(400, "q needs at least 2 characters")
    limit = number_arg("limit", 30, 1, 100)
    offset = number_arg("offset", 0, 0, 1_000_000)
    user = prefs.optional_user()
    sort = request.args.get("sort") or ("match" if user else "rating")
    if sort not in SORTS:
        abort(400, "Invalid sort")
    if sort == "match" and not user:
        abort(400, "Sorting by match needs your preferences")

    day = hours.tonight_day()
    only_open = request.args.get("open") == "1"  # only venues whose hours say they are open tonight
    items = []
    for venue in venues:
        if venue["closed"] or q not in (venue["name"] or "").lower():
            continue
        if any(venue[key] != value for key, value in filters.items()):
            continue
        open_tonight, tonight_hours = hours.tonight(venue, day)
        if only_open and open_tonight is not True:
            continue
        item = {field: venue[field] for field in CARD_FIELDS}
        item["open_tonight"], item["tonight_hours"] = open_tonight, tonight_hours
        match = model.score_venue(venue, user) if user else None
        item["score"] = match["score"] if match else None
        item["recommend"] = ("yes" if match["recommend"] else "no") if match else None
        item["reasons"] = match["reasons"] if match else None
        items.append(item)

    if sort == "match":
        items.sort(key=lambda item: (-item["score"], item["name"].lower()))
    elif sort == "rating":
        items.sort(key=rating_order)
    else:
        items.sort(key=lambda item: item["name"].lower())
    return jsonify({"total": len(items), "items": items[offset:offset + limit]})
