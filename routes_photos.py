"""Venue photos from Google Places, through the server so the API key never reaches the browser.

Set GOOGLE_MAPS_API_KEY (a key with the Places API (New) turned on) on the app service. Without it, or for a
venue with no Google match or no photos, /api/photo answers 404 and the app shows its drawn cover instead.
Each venue costs one Place Details and one Place Photo call, then the photo address is kept for 12 hours."""
import json
import os
import time
import urllib.error
import urllib.parse
import urllib.request

from flask import Blueprint, abort, redirect, request

import db

bp = Blueprint("photos", __name__)

PLACES = "https://places.googleapis.com/v1"
KEEP_SECONDS = 12 * 60 * 60
_cache = {}  # place id -> (photo url or None, time fetched)


def api_key():
    return os.environ.get("GOOGLE_MAPS_API_KEY", "").strip()


def fetch_json(url, headers):
    with urllib.request.urlopen(urllib.request.Request(url, headers=headers), timeout=8) as response:
        return json.loads(response.read())


def photo_url(place_id):
    """A short-lived Google address for the venue's first photo, or None when it has none."""
    key = api_key()
    place = fetch_json(
        f"{PLACES}/places/{urllib.parse.quote(place_id)}",
        {"X-Goog-Api-Key": key, "X-Goog-FieldMask": "photos"},
    )
    photos = place.get("photos") or []
    if not photos:
        return None
    query = urllib.parse.urlencode({"maxWidthPx": 800, "skipHttpRedirect": "true"})
    media = fetch_json(f"{PLACES}/{photos[0]['name']}/media?{query}", {"X-Goog-Api-Key": key})
    return media.get("photoUri")


@bp.get("/api/photo")
def photo():
    if not api_key():
        abort(404, "Photos are not set up")
    venue = db.get_venue(request.args.get("osm_id", ""))
    if not venue or not venue["google_place_id"]:
        abort(404, "No photo")
    place_id = venue["google_place_id"]
    cached = _cache.get(place_id)
    if not cached or time.time() - cached[1] > KEEP_SECONDS:
        try:
            cached = (photo_url(place_id), time.time())
        except (urllib.error.URLError, TimeoutError, ValueError, KeyError):
            abort(404, "No photo")  # not cached, so the next request tries again
        _cache[place_id] = cached
    if not cached[0]:
        abort(404, "No photo")
    response = redirect(cached[0])
    response.headers["Cache-Control"] = "public, max-age=3600"
    return response
