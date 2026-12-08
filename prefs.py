"""The 7 preference inputs: allowed values and validation."""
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


def user_from_request():
    """Read and check all 7 preferences from the query string. 400 if any is missing or not allowed."""
    user = {}
    for key, allowed in CHOICES.items():
        value = request.args.get(key, type=int) if key in NUMBERS else request.args.get(key)
        if value not in allowed:
            abort(400, f"Invalid {key}")
        user[key] = value
    return user


def optional_user():
    """Same as user_from_request, but None when the request carries no preferences at all."""
    if not any(key in request.args for key in CHOICES):
        return None
    return user_from_request()
