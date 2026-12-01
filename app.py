import os

import psycopg
from dotenv import load_dotenv
from flask import Flask, abort, jsonify, request, send_from_directory
from psycopg.rows import dict_row

load_dotenv()

DIST = os.path.join(os.path.dirname(__file__), "frontend", "dist")

app = Flask(__name__)

# Fitted coefficients from https://github.com/Litwee/Model. No fitting here.
INTERCEPT = 7.013277866520579
WEIGHTS = {
    "genre_match": 1.4596300155085238,
    "vibe_match": 0.9800261658270312,
    "size_match": 0.605295879851897,
    "over_budget": -0.6947616029992435,
    "crowd_age_gap": -0.08139775691237831,
    "different_borough": -0.34877716167238765,
    "wait_over_limit_min": -0.0358087692444455,
}

BUDGET_TIER = {
    "Under $40": 1,
    "$40-80": 2,
    "$80-150": 3,
    "$150+": 4,
}

CHOICES = {
    "age": list(range(21, 63)),
    "home_borough": [
        "Manhattan",
        "Brooklyn",
        "Queens",
        "Bronx",
        "Staten Island",
        "NJ / outside NYC",
    ],
    "primary_genre_pref": [
        "Hip-Hop/R&B",
        "House/Techno",
        "EDM/Top 40",
        "Latin/Reggaeton",
        "Indie/Alternative",
        "Pop/Throwbacks",
        "Disco/Funk",
        "Afrobeats/Dancehall",
        "Jazz/Soul",
    ],
    "preferred_vibe": [
        "High-energy dance floor",
        "Chill lounge",
        "Live music/performance",
        "Underground/experimental",
    ],
    "crowd_size_pref": [
        "Intimate (under 150)",
        "Medium (150-500)",
        "Packed (500+)",
    ],
    "nightly_budget": ["Under $40", "$40-80", "$80-150", "$150+"],
    "max_line_wait_min": [10, 20, 30, 45, 60],
}


def user_from_request():
    user = {
        "age": request.args.get("age", type=int),
        "home_borough": request.args.get("home_borough"),
        "primary_genre_pref": request.args.get("primary_genre_pref"),
        "preferred_vibe": request.args.get("preferred_vibe"),
        "crowd_size_pref": request.args.get("crowd_size_pref"),
        "nightly_budget": request.args.get("nightly_budget"),
        "max_line_wait_min": request.args.get("max_line_wait_min", type=int),
    }
    for key, allowed in CHOICES.items():
        if user[key] not in allowed:
            abort(400, f"Invalid {key}")
    return user


def features_for(venue, user):
    return {
        "genre_match": int(venue["primary_genre"] == user["primary_genre_pref"]),
        "vibe_match": int(venue["vibe"] == user["preferred_vibe"]),
        "size_match": int(venue["capacity_band"] == user["crowd_size_pref"]),
        "over_budget": max(0, int(venue["price_tier"]) - BUDGET_TIER[user["nightly_budget"]]),
        "crowd_age_gap": abs(float(user["age"]) - float(venue["crowd_avg_age"])),
        "different_borough": int(venue["borough"] != user["home_borough"]),
        "wait_over_limit_min": max(0.0, float(venue["wait_minutes"]) - float(user["max_line_wait_min"])),
    }


def predict(features):
    score = INTERCEPT + sum(WEIGHTS[name] * float(features[name]) for name in WEIGHTS)
    return {"score": score, "recommend": score >= 7}


@app.get("/")
def index():
    return send_from_directory(DIST, "index.html")


def db():
    return psycopg.connect(os.environ["DATABASE_URL"], row_factory=dict_row, connect_timeout=15)


@app.get("/venues")
@app.get("/api/venues")
def venues():
    user = user_from_request()
    with db() as connection:
        rows = connection.execute(
            """
            SELECT v.name, v.amenity, f.borough, f.primary_genre, f.vibe,
                   f.capacity_band, f.price_tier, f.crowd_avg_age, f.wait_minutes
            FROM venues v
            JOIN venue_features f USING (osm_id)
            """
        ).fetchall()

    ranked = []
    for row in rows:
        prediction = predict(features_for(row, user))
        ranked.append(
            {
                "name": row["name"],
                "amenity": row["amenity"],
                "score": round(prediction["score"], 2),
                "recommend": "yes" if prediction["recommend"] else "no",
            }
        )
    ranked.sort(key=lambda item: item["score"], reverse=True)
    return jsonify(ranked)


@app.get("/<path:path>")
def frontend_assets(path):
    file_path = os.path.join(DIST, path)
    if os.path.isfile(file_path):
        return send_from_directory(DIST, path)
    abort(404)


if __name__ == "__main__":
    app.run(port=int(os.environ.get("PORT", 8000)), host="0.0.0.0")
