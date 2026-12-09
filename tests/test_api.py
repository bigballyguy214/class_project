"""API tests against a throwaway local database (see conftest.py)."""
import db

PICKS = ("age=23&home_borough=Manhattan&crowd_size_pref=Medium+(150-500)&nightly_budget=%2440-80"
         "&max_line_wait_min=20&preferred_vibe=Chill+lounge")
GENRES = "&primary_genre_pref=Hip-Hop%2FR%26B&primary_genre_pref=House%2FTechno"


def first_ids(count):
    return [venue["osm_id"] for venue in db.all_venues() if not venue["closed"]][:count]


def test_tonight_takes_several_genres_and_priorities(client):
    response = client.get(f"/api/venues?fit=1&limit=3&{PICKS}{GENRES}&w_music=2")
    assert response.status_code == 200 and len(response.get_json()) == 3
    assert client.get(f"/api/venues?{PICKS}{GENRES}&w_music=7").status_code == 400
    assert client.get(f"/api/venues?{PICKS}").status_code == 400  # music is required


def test_location_gives_distance_and_nearest_sort(client):
    body = client.get(f"/api/browse?sort=distance&{PICKS}{GENRES}&lat=40.72&lon=-73.99").get_json()
    distances = [item["distance_km"] for item in body["items"]]
    assert distances == sorted(distances)
    assert client.get(f"/api/browse?sort=distance&{PICKS}{GENRES}").status_code == 400
    assert client.get(f"/api/venues?{PICKS}{GENRES}&lat=51.5&lon=-0.1").status_code == 400


def test_browse_multi_genre_is_any_of(client):
    one = client.get("/api/browse?genre=Hip-Hop%2FR%26B").get_json()["total"]
    two = client.get("/api/browse?genre=House%2FTechno").get_json()["total"]
    both = client.get("/api/browse?genre=Hip-Hop%2FR%26B&genre=House%2FTechno").get_json()["total"]
    assert both == one + two
    assert client.get("/api/browse?borough=Brooklyn&borough=Queens").status_code == 400


def test_browse_saved_ids(client):
    ids = first_ids(2)
    body = client.get(f"/api/browse?ids={ids[0]}&ids={ids[1]}").get_json()
    assert sorted(item["osm_id"] for item in body["items"]) == sorted(ids)
    assert client.get("/api/browse?ids=-").get_json()["total"] == 0


def test_owner_must_be_verified(client):
    venue, other = first_ids(2)
    assert client.post("/api/owner/updates", json={"osm_id": venue, "dj": "X"}).status_code == 403
    claim = client.post("/api/owner/claims", json={
        "osm_id": venue, "owner_name": "Sam", "email": "sam@example.com", "role": "Owner",
        "proof": "Call the bar and ask for Sam"}).get_json()
    key = {"X-Owner-Key": claim["key"]}
    assert client.get(f"/api/owner?osm_id={venue}", headers=key).get_json()["claim"]["status"] == "pending"
    assert client.post("/api/owner/updates", json={"osm_id": venue, "dj": "X"}, headers=key).status_code == 403
    with db.connect() as connection:
        connection.execute("UPDATE owner_claims SET status = 'approved' WHERE id = %s", (claim["claim"]["id"],))
    posted = client.post("/api/owner/updates", json={"osm_id": venue, "dj": "DJ Test"}, headers=key)
    assert posted.status_code == 201 and posted.get_json()["verified"] is True
    assert client.post("/api/owner/updates", json={"osm_id": other, "dj": "X"}, headers=key).status_code == 403
    regulars = client.post("/api/owner/regulars", json={"osm_id": venue, "weekday": "friday", "note": "DJs at 10"},
                           headers=key)
    assert regulars.get_json() == {"friday": "DJs at 10"}
    assert client.get(f"/api/owner?osm_id={venue}").get_json()["regulars"] == {"friday": "DJs at 10"}


def test_claim_review_needs_the_team_key(client, monkeypatch):
    assert client.get("/api/admin/claims").status_code == 404  # off without ADMIN_KEY
    monkeypatch.setenv("ADMIN_KEY", "team-secret")
    assert client.get("/api/admin/claims", headers={"X-Admin-Key": "wrong"}).status_code == 403
    venue = first_ids(3)[2]
    claim = client.post("/api/owner/claims", json={
        "osm_id": venue, "owner_name": "Ana", "email": "ana@example.com", "role": "General manager",
        "proof": "My name is on the website"}).get_json()["claim"]
    team = {"X-Admin-Key": "team-secret"}
    assert claim["id"] in [row["id"] for row in client.get("/api/admin/claims", headers=team).get_json()]
    reviewed = client.post(f"/api/admin/claims/{claim['id']}", json={"status": "rejected", "note": "No answer"},
                           headers=team)
    assert reviewed.get_json()["status"] == "rejected"


def test_live_scout_reports_change_the_wait(client):
    venue = first_ids(4)[3]
    report = {"osm_id": venue, "scout_name": "Tester", "crowd": 5, "dancing": "lots", "line_minutes": 60,
              "genre": "Jazz/Soul"}
    assert client.post("/api/reports", json=report).status_code == 201
    db._cache["at"] = 0  # the venue list is cached for a minute
    match = client.get(f"/api/venue?osm_id={venue}&{PICKS}{GENRES}").get_json()["match"]
    assert any(text.startswith("Scouted just now: line about 60 min") for text in match["reasons"]["watch"])
