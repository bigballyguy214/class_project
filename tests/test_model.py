"""Model and scoring rules. No database needed."""
import model

VENUE = {
    "primary_genre": "House/Techno", "vibe": "Chill lounge", "capacity_band": "Medium (150-500)", "price_tier": 2,
    "borough": "Brooklyn", "wait_minutes": 5, "crowd_age_band": "mixed", "google_rating": 4.6,
    "google_review_count": 400, "lat": 40.72, "lon": -73.95, "live": None, "genre_source": "reviews",
}
USER = {
    "primary_genre_pref": ["Hip-Hop/R&B", "House/Techno"], "preferred_vibe": ["High-energy dance floor"],
    "crowd_size_pref": "Medium (150-500)", "nightly_budget": "$40-80", "home_borough": "Manhattan",
    "max_line_wait_min": 20, "age": 23, "priorities": {}, "location": None,
}


def test_any_of_several_genres_matches():
    assert model.features_for(VENUE, USER)["genre_match"] == 1
    assert model.features_for(VENUE, {**USER, "primary_genre_pref": ["Jazz/Soul"]})["genre_match"] == 0


def test_all_normal_priorities_are_plain_model_v2():
    features = model.features_for(VENUE, USER)
    normal = {factor: 1 for factor in model.FACTOR_TERMS}
    assert model.predict(features, normal) == model.predict(features)


def test_priorities_move_the_score_the_right_way():
    features = model.features_for(VENUE, USER)
    base = model.raw_score(features)
    assert model.raw_score(features, {"music": 2}) > base  # a match counts more
    assert model.raw_score(features, {"music": 0}) < base  # a match no longer counts
    assert model.raw_score(features, {"distance": 0}) > base  # the other-borough penalty is dropped


def test_dont_mind_skips_the_fit_check():
    features = model.features_for({**VENUE, "price_tier": 4}, USER)
    assert not model.fits_picks(features)
    assert model.fits_picks(features, {"price": 0})


def test_live_scout_line_replaces_typical_wait():
    live = {**VENUE, "live": {"reports": 2, "line_minutes": 45, "crowd": 4.5, "minutes_ago": 10}}
    assert model.features_for(live, USER)["wait_over_limit_min"] == 25
    reasons = model.reasons(live, model.features_for(live, USER), USER)
    assert any(text.startswith("Scouted 10 min ago: line about 45 min") for text in reasons["watch"])


def test_location_uses_real_distance():
    near = {**USER, "location": (40.72, -73.95)}
    far = {**USER, "location": (40.85, -73.85)}
    assert model.features_for(VENUE, near)["different_borough"] == 0
    assert model.features_for(VENUE, far)["different_borough"] > 1
    assert model.score_venue(VENUE, near)["distance_km"] == 0.0


def test_scores_stay_between_2_and_10_but_rank_does_not_cap():
    great = {**VENUE, "google_rating": 5.0, "google_review_count": 5000}
    result = model.score_venue(great, {**USER, "priorities": {"rating": 2}})
    assert result["score"] == 10.0 and result["rank"] > 10
