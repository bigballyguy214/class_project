import math
import os

from flask import Flask, abort, jsonify, render_template, request

app = Flask(__name__)

# Fitted v1 OLS on log(1 + Yelp review count). Training stays in the model repository.
INTERCEPT = 4.0156
THRESHOLD_REVIEWS = 233.0
WEIGHTS = {
    "price_cheap": -0.7410,
    "price_high": 0.1307,
    "noise_quiet": -0.6327,
    "noise_loud": -0.0196,
    "noise_very_loud": -0.2499,
    "music_dj": 0.0270,
    "music_live": -0.0769,
    "music_karaoke": -0.3178,
    "music_jukebox": 0.2571,
    "good_for_dancing": 0.0301,
    "happy_hour": 0.2125,
    "closes_late_weekend": -0.2134,
    "good_for_groups": 0.3429,
    "outdoor_seating": 0.3836,
    "has_tv": -0.4636,
    "serves_food": 0.7614,
    "cocktail_bar": 0.2168,
    "dive_bar": 0.0447,
    "sports_bar": -0.3770,
    "wine_bar": 0.0804,
    "pub": -0.1199,
    "lounge": -0.1917,
    "dance_club": 0.1686,
    "beer_bar": 0.1896,
    "music_venue": 0.3685,
}

YES_NO = ("0", "1")
PRICE_LEVELS = ("1", "2", "3")
NOISE_LEVELS = ("average", "quiet", "loud", "very_loud")
BAR_TYPES = (
    "cocktail_bar",
    "dive_bar",
    "sports_bar",
    "wine_bar",
    "pub",
    "lounge",
    "dance_club",
    "beer_bar",
    "music_venue",
)
FLAGS = (
    "music_dj",
    "music_live",
    "music_karaoke",
    "music_jukebox",
    "good_for_dancing",
    "happy_hour",
    "closes_late_weekend",
    "good_for_groups",
    "outdoor_seating",
    "has_tv",
    "serves_food",
)


def flag(name):
    value = request.args.get(name, "0")
    if value not in YES_NO:
        abort(400, f"Invalid {name}")
    return int(value)


def features_from_request():
    price = request.args.get("price")
    noise = request.args.get("noise")
    if price not in PRICE_LEVELS or noise not in NOISE_LEVELS:
        abort(400, "Invalid price or noise")
    features = {name: 0.0 for name in WEIGHTS}
    features["price_cheap"] = float(price == "1")
    features["price_high"] = float(price == "3")
    features["noise_quiet"] = float(noise == "quiet")
    features["noise_loud"] = float(noise == "loud")
    features["noise_very_loud"] = float(noise == "very_loud")
    for name in FLAGS:
        features[name] = float(flag(name))
    for name in BAR_TYPES:
        features[name] = float(flag(name))
    return features


def predict(features):
    log_reviews = INTERCEPT + sum(WEIGHTS[name] * features[name] for name in WEIGHTS)
    reviews = max(math.expm1(log_reviews), 0.0)
    return {
        "predicted_reviews": round(reviews, 1),
        "scout_bounty": reviews >= THRESHOLD_REVIEWS,
        "threshold_reviews": THRESHOLD_REVIEWS,
    }


@app.get("/")
def index():
    return render_template("index.html")


@app.get("/predict")
def predict_route():
    return jsonify(predict(features_from_request()))


if __name__ == "__main__":
    app.run(port=int(os.environ.get("PORT", 8000)), host="0.0.0.0")
