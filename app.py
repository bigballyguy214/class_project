import importlib
import os

from flask import Flask, abort, jsonify, send_from_directory
from werkzeug.exceptions import HTTPException

DIST = os.path.join(os.path.dirname(__file__), "frontend", "dist")
BLUEPRINTS = ["routes_tonight", "routes_browse", "routes_scout", "routes_owner", "routes_photos"]  # one file per feature area; each defines `bp`

app = Flask(__name__)
for name in BLUEPRINTS:
    app.register_blueprint(importlib.import_module(name).bp)


@app.errorhandler(HTTPException)
def json_error(error):
    """Every error leaves as JSON so the frontend can show the message."""
    return jsonify({"error": error.description}), error.code


@app.get("/")
def index():
    return send_from_directory(DIST, "index.html")


@app.get("/<path:path>")
def frontend_assets(path):
    if os.path.isfile(os.path.join(DIST, path)):
        return send_from_directory(DIST, path)
    abort(404)


if __name__ == "__main__":
    app.run(port=int(os.environ.get("PORT", 8000)), host="0.0.0.0")
