"""The fitted model and the decision rule. Nothing is fitted in this repo.

Model v2: a linear regression fitted on real Google review ratings of these venues (2 x stars, so 2 to 10).
The numbers below are copied from v2/outputs/model_v2.json in the model repo:
https://github.com/bigballyguy214/V1_model
"""
import math

MODEL_VERSION = "v2"

INTERCEPT = 3.1578160367180805
WEIGHTS = {
    "genre_match": 0.1584177613351026,
    "vibe_match": 0.04522328303913316,
    "size_match": 0.03616169034012683,
    "over_budget": -0.10518546529314271,
    "different_borough": -0.034377180386737434,
    "wait_over_limit_min": -0.004805752422133795,
    "crowd_age_match": 0.10068805912412698,
    "venue_rating": 1.348609268180925,
    "log_reviews": -0.011220771817874642,
}
# Decision rule: recommend a venue when its predicted rating beats the average real rating.
RECOMMEND_AT = 9.07634454933605

# A venue's Google rating is pulled toward the city average until it has about 50 reviews,
# so three 5-star reviews do not outrank a place with a thousand.
PRIOR_RATING = 4.370135424091234
PRIOR_REVIEWS = 50
MISSING_LOG_REVIEWS = 2.611723308007342  # used when a venue has no Google match

BUDGET_TIER = {"Under $40": 1, "$40-80": 2, "$80-150": 3, "$150+": 4}

# Personal priorities (see prefs.PRIORITIES). Each factor scales the model terms it owns:
# 0 = does not matter (the term is dropped), 1 = as fitted, 2 = matters most (the term counts 3 times).
PRIORITY_SCALE = {0: 0.0, 1: 1.0, 2: 3.0}
FACTOR_TERMS = {
    "music": ["genre_match"],
    "vibe": ["vibe_match"],
    "crowd": ["size_match", "crowd_age_match"],
    "price": ["over_budget"],
    "line": ["wait_over_limit_min"],
    "distance": ["different_borough"],
    "rating": ["venue_rating"],
}
# A term is scaled around this value, so a priority moves venues apart without moving the whole scale.
# The rating term is scaled around the city average, every other term around "no match / no penalty".
TERM_CENTER = {"venue_rating": PRIOR_RATING}


# With the user's exact location, distance replaces "a different borough": FAR_KM away counts like
# another borough (the fitted weight), and the term stops growing at twice that.
FAR_KM = 5.0


def distance_km(venue, location):
    """Straight-line distance in km, or None without both points."""
    if not location or venue.get("lat") is None or venue.get("lon") is None:
        return None
    lat1, lon1 = map(math.radians, location)
    lat2, lon2 = math.radians(venue["lat"]), math.radians(venue["lon"])
    a = math.sin((lat2 - lat1) / 2) ** 2 + math.cos(lat1) * math.cos(lat2) * math.sin((lon2 - lon1) / 2) ** 2
    return 6371 * 2 * math.asin(math.sqrt(a))


def expected_wait(venue):
    """Scouts' line from the last 2 hours when there is one, otherwise the typical wait from Google reviews."""
    live = venue.get("live")
    if live and live["line_minutes"] is not None:
        return live["line_minutes"]
    return venue["wait_minutes"]


def age_band(age):
    return "21-25" if age <= 25 else "26-34" if age <= 34 else "35+"


def steady_rating(venue):
    """Google rating, steadied for venues with few reviews. The city average when there is no rating."""
    rating, count = venue["google_rating"], venue["google_review_count"]
    if rating is None or not count:
        return PRIOR_RATING
    return (rating * count + PRIOR_RATING * PRIOR_REVIEWS) / (count + PRIOR_REVIEWS)


def features_for(venue, user):
    """Turn one venue and one user's preferences into the model's inputs.
    A venue fact we do not have (None) never counts as a match and never as a penalty."""
    count = venue["google_review_count"]
    km = distance_km(venue, user.get("location"))
    away = min(km / FAR_KM, 2.0) if km is not None else int(venue["borough"] != user["home_borough"])
    return {
        "genre_match": int(venue["primary_genre"] in user["primary_genre_pref"]),
        "vibe_match": int(venue["vibe"] in user["preferred_vibe"]),
        "size_match": int(venue["capacity_band"] == user["crowd_size_pref"]),
        "over_budget": max(0, (venue["price_tier"] or 1) - BUDGET_TIER[user["nightly_budget"]]),
        "different_borough": away,
        "wait_over_limit_min": max(0.0, (expected_wait(venue) or 0) - user["max_line_wait_min"]),
        "crowd_age_match": int(venue["crowd_age_band"] in (age_band(user["age"]), "mixed")),
        "venue_rating": steady_rating(venue),
        "log_reviews": math.log10(count) if count else MISSING_LOG_REVIEWS,
    }


def raw_score(features, priorities=None):
    """The model's score before it is held to 2..10. Lists sort by this, so venues above 10 do not tie.
    With priorities, each factor's terms are scaled by how much it matters to the user;
    with none (or all normal) this is exactly model v2."""
    score = INTERCEPT + sum(WEIGHTS[name] * features[name] for name in WEIGHTS)
    for factor, level in (priorities or {}).items():
        extra = PRIORITY_SCALE[level] - 1
        for name in FACTOR_TERMS[factor]:
            score += extra * WEIGHTS[name] * (features[name] - TERM_CENTER.get(name, 0))
    return score


def predict(features, priorities=None):
    """Predicted rating out of 10."""
    return max(2.0, min(10.0, raw_score(features, priorities)))


def reasons(venue, features, user):
    """Plain-language reasons for the score: what fits, and what to watch."""
    good, watch = [], []
    live = venue.get("live")
    if live:
        when = "just now" if live["minutes_ago"] < 1 else f"{live['minutes_ago']} min ago"
        busy = f", crowd {live['crowd']:g} of 5" if live["crowd"] is not None else ""
        line = "no line" if not live["line_minutes"] else f"line about {live['line_minutes']} min"
        (watch if features["wait_over_limit_min"] else good).append(f"Scouted {when}: {line}{busy}")
    if features["genre_match"]:
        heard = "Scouts hear your music" if venue.get("genre_source") == "scouts" else "Plays your music"
        good.append(f"{heard} ({venue['primary_genre']})")
    if features["vibe_match"]:
        good.append(f"Your vibe: {venue['vibe']}")
    if features["size_match"]:
        good.append("The crowd size you like")
    if features["crowd_age_match"]:
        good.append("Crowd around your age")
    rating, count = venue["google_rating"], venue["google_review_count"]
    if rating and count and count >= 50 and rating >= 4.5:
        good.append(f"Rated {rating:.1f} by {count:,} people on Google")
    elif rating and rating < 4.0:
        watch.append(f"Rated {rating:.1f} on Google")
    elif not count or count < 50:
        watch.append("Few reviews so far")
    if features["over_budget"]:
        watch.append("Pricier than your budget")
    elif venue["price_tier"]:
        good.append("Within your budget")
    if not live:
        if features["wait_over_limit_min"]:
            watch.append(f"About {round(features['wait_over_limit_min'])} min over your line limit")
        elif venue["wait_minutes"] is not None:
            good.append("Line within your limit")
    km = distance_km(venue, user.get("location"))
    if km is not None:
        text = f"{km:.1f} km away"
        (watch if km > FAR_KM else good).append(text)
    elif features["different_borough"]:
        watch.append(f"In {venue['borough']}, not your borough")
    else:
        good.append("In your borough")
    return {"good": good, "watch": watch}


def fits_picks(features, priorities=None):
    """True when the venue has the music or the vibe the user asked for and stays inside their budget and line limit.
    Tonight's pick is chosen among these, so a top-rated place of the wrong kind cannot win.
    A factor the user marked as not mattering (priority 0) is not checked."""
    matters = {factor: level > 0 for factor, level in (priorities or {}).items()}
    kind_checks = [features[term] for factor, term in (("music", "genre_match"), ("vibe", "vibe_match")) if matters.get(factor, True)]
    return bool(
        (not kind_checks or any(kind_checks))
        and (not matters.get("price", True) or features["over_budget"] == 0)
        and (not matters.get("line", True) or features["wait_over_limit_min"] == 0)
    )


def score_venue(venue, user):
    features = features_for(venue, user)
    priorities = user.get("priorities")
    raw = raw_score(features, priorities)
    km = distance_km(venue, user.get("location"))
    score = max(2.0, min(10.0, raw))
    return {
        "score": round(score, 2),
        "rank": raw,
        "recommend": score >= RECOMMEND_AT,
        "fits": fits_picks(features, priorities),
        "reasons": reasons(venue, features, user),
        "distance_km": round(km, 1) if km is not None else None,
    }
