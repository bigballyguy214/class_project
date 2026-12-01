import os
import psycopg
from flask import Flask, jsonify, render_template

app = Flask(__name__)


@app.get("/")
def index():
    return render_template("index.html")


@app.get("/venues")
def venues():
    with psycopg.connect(os.environ["DATABASE_URL"]) as connection:
        rows = connection.execute(
            "SELECT name, amenity, addr FROM venues ORDER BY osm_id LIMIT 3"
        ).fetchall()
    return jsonify(rows)


if __name__ == "__main__":
    app.run(port=int(os.environ.get("PORT", 8000)), host="0.0.0.0")
