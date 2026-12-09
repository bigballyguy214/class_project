"""Browse and search: filter, sort and page the venue list. Filtering happens in Python on the cached venues."""
from flask import Blueprint, abort, jsonify, request

import db
import hours
import model
import prefs

bp = Blueprint("browse", __name__)

CARD_FIELDS = (
    "osm_id", "name", "amenity", "borough", "primary_genre", "vibe", "capacity_band",
    "price_tier", "wait_minutes", "google_rating", "google_review_count", "price_pp_usd", "google_place_id",
)
SORTS = ("match", "rating", "name", "distance")
MAX_IDS = 200  # saved venues sent with ?ids=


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
    """Collect the filters from the query string and reject values that can never match.
    Each filter is the set of values a venue may have. Music and vibe take several values
    (repeat the parameter), and a venue matches if it has any of them."""
    filters = {}
    allowed = {
        "genre": ("primary_genre", prefs.CHOICES["primary_genre_pref"], True),
        "vibe": ("vibe", prefs.CHOICES["preferred_vibe"], True),
        "borough": ("borough", sorted({v["borough"] for v in venues}), False),
        "amenity": ("amenity", sorted({v["amenity"] for v in venues}), False),
    }
    for param, (key, choices, multiple) in allowed.items():
        values = [value for value in request.args.getlist(param) if value]
        if not values:
            continue
        if not multiple and len(values) > 1:
            abort(400, f"Pick one {param}")
        if any(value not in choices for value in values):
            abort(400, f"Invalid {param}")
        filters[key] = set(values)
    price = number_arg("price", None, 1, 4)
    if price:
        filters["price_tier"] = {price}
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
    if sort == "distance" and not (user and user["location"]):
        abort(400, "Sorting by distance needs your location")
    ids = request.args.getlist("ids")
    if len(ids) > MAX_IDS:
        abort(400, f"At most {MAX_IDS} ids")
    only_ids = set(ids) if "ids" in request.args else None  # saved venues; an empty list means none

    day = hours.tonight_day()
    only_open = request.args.get("open") == "1"  # only venues whose hours say they are open tonight
    items = []
    for venue in venues:
        if venue["closed"] or q not in (venue["name"] or "").lower():
            continue
        if only_ids is not None and venue["osm_id"] not in only_ids:
            continue
        if any(venue[key] not in values for key, values in filters.items()):
            continue
        open_tonight, tonight_hours = hours.tonight(venue, day)
        if only_open and open_tonight is not True:
            continue
        item = {field: venue[field] for field in CARD_FIELDS}
        item["open_tonight"], item["tonight_hours"] = open_tonight, tonight_hours
        match = model.score_venue(venue, user) if user else None
        item["score"] = match["score"] if match else None
        item["rank"] = match["rank"] if match else None  # uncapped score, for sorting
        item["recommend"] = ("yes" if match["recommend"] else "no") if match else None
        item["reasons"] = match["reasons"] if match else None
        item["distance_km"] = match["distance_km"] if match else None
        items.append(item)

    if sort == "match":
        items.sort(key=lambda item: (-item["rank"], item["name"].lower()))
    elif sort == "distance":
        items.sort(key=lambda item: (item["distance_km"] is None, item["distance_km"] or 0, item["name"].lower()))
    elif sort == "rating":
        items.sort(key=rating_order)
    else:
        items.sort(key=lambda item: item["name"].lower())
    return jsonify({"total": len(items), "items": items[offset:offset + limit]})
