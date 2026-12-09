"""The preference inputs: allowed values and validation.

Music and vibe take one or more values (repeat the parameter: ?primary_genre_pref=A&primary_genre_pref=B).
The priorities are optional: how much each factor counts in the match, 0 (does not matter), 1 (normal, the
default) or 2 (matters most). Leaving them all at 1 gives the plain model v2 score."""
from flask import abort, request

CHOICES = {
    "age": list(range(21, 63)),
    "home_borough": ["Manhattan", "Brooklyn", "Queens", "Bronx", "Staten Island", "NJ / outside NYC"],
    "primary_genre_pref": [
        "Hip-Hop/R&B", "House/Techno", "EDM/Top 40", "Latin/Reggaeton", "Indie/Alternative",
        "Pop/Throwbacks", "Disco/Funk", "Afrobeats/Dancehall", "Jazz/Soul",
    ],
    "preferred_vibe": ["High-energy dance floor", "Chill lounge", "Live music/performance", "Underground/experimental"],
    "crowd_size_pref": ["Intimate (under 150)", "Medium (150-500)", "Packed (500+)"],
    "nightly_budget": ["Under $40", "$40-80", "$80-150", "$150+"],
    "max_line_wait_min": [10, 20, 30, 45, 60],
}
NUMBERS = ("age", "max_line_wait_min")
MULTI = ("primary_genre_pref", "preferred_vibe")  # one or more values each

# What the user can prioritize, and the query parameter for each.
PRIORITIES = {
    "music": "w_music",
    "vibe": "w_vibe",
    "crowd": "w_crowd",
    "price": "w_price",
    "line": "w_line",
    "distance": "w_distance",
    "rating": "w_rating",
}
PRIORITY_LEVELS = (0, 1, 2)
# Optional exact location (?lat=40.72&lon=-73.99). Only points around New York are accepted.
NYC_BOX = {"lat": (40.3, 41.2), "lon": (-74.6, -73.4)}


def read_multi(key):
    """All values given for a multi-select field, in the order of CHOICES, without repeats. 400 if none or any is not allowed."""
    values = request.args.getlist(key)
    if not values or any(value not in CHOICES[key] for value in values):
        abort(400, f"Invalid {key}")
    return [option for option in CHOICES[key] if option in values]


def read_priorities():
    """Priority level per factor. Missing means 1 (normal)."""
    levels = {}
    for factor, param in PRIORITIES.items():
        text = request.args.get(param)
        if text is None or text == "":
            levels[factor] = 1
            continue
        if text not in {str(level) for level in PRIORITY_LEVELS}:
            abort(400, f"Invalid {param}")
        levels[factor] = int(text)
    return levels


def read_location():
    """(lat, lon) when both are given, None when neither is. 400 if only one, or outside the New York area."""
    lat, lon = request.args.get("lat"), request.args.get("lon")
    if not lat and not lon:
        return None
    try:
        point = (float(lat), float(lon))
    except (TypeError, ValueError):
        abort(400, "Invalid location")
    if not all(low <= value <= high for value, (low, high) in zip(point, NYC_BOX.values())):
        abort(400, "Location must be in the New York area")
    return point


def user_from_request():
    """Read and check all 7 preferences (and the optional priorities). 400 if any is missing or not allowed."""
    user = {}
    for key, allowed in CHOICES.items():
        if key in MULTI:
            user[key] = read_multi(key)
            continue
        value = request.args.get(key, type=int) if key in NUMBERS else request.args.get(key)
        if value not in allowed:
            abort(400, f"Invalid {key}")
        user[key] = value
    user["priorities"] = read_priorities()
    user["location"] = read_location()
    return user


def optional_user():
    """Same as user_from_request, but None when the request carries no preferences at all."""
    if not any(key in request.args for key in CHOICES):
        return None
    return user_from_request()
