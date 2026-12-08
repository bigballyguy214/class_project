# PRD: Venue profile

## Problem

A ranked list or a top pick gives a name and a number. Before choosing where to spend a night, a person wants to know why the place fits them and what is actually known about it: rating, price, wait, noise, music, hours, address. Today that means opening Google Maps and reading reviews.

## User

A student or young professional in New York who has seen a venue in Tonight or Browse and wants to decide, in a few seconds, whether to go.

## Acceptance criteria

1. The page opens from a link `#/venue?osm_id=node/123` and shows the venue name, its type and its borough.
2. When the user has saved their 7 preferences, a large match score (out of 10) shows next to the name, and a "Why it fits you" card lists the model's reasons. Reasons that help show a check icon. Reasons to watch show an alert icon.
3. When the user has not saved preferences, there is no score. The card says "Set your picks to see how well this place fits you" and links to the preferences screen.
4. A facts list shows one row per fact: Google rating and review count, price per person, typical wait, noise, music, vibe, crowd size, crowd age, venue type (first three), address, hours, and website when the venue has one.
5. A fact the data does not have shows "Not listed" in muted text. The row is never hidden and no value is invented.
6. Hours show today's line in bold. A "Show week" button expands the full week.
7. The address opens Google Maps. "Open in Maps" does the same for the venue itself.
8. Under the facts, a note says where the numbers come from: "Rating, price, wait and noise come from Google reviews. Music and vibe are tagged from what reviewers wrote."
9. "Scout this place" opens the scout form for this venue.
10. A venue that Google lists as permanently closed shows the banner "Google lists this venue as permanently closed." and has no Scout button.
11. The block for the latest owner update and scout reports sits between the fit card and the facts (built in the scout and owner features; it shows nothing when there is no data).
12. Loading shows a skeleton of the page. An unknown id or a failed request shows "Could not load this venue." with a Back button. Back returns to the previous screen, or to Browse when there is no history.
13. At 360 px wide there is no sideways scroll and the two buttons stay in view. From 768 px the fit card sits on the left and the facts on the right. Everything can be used with the keyboard.

## Data needed

One venue from `db.get_venue()` (Google Maps data joined to the venue list), and, when preferences are sent, the model's score for that venue.

| Field | Used for |
|---|---|
| `name`, `amenity`, `borough` | header |
| `google_rating`, `google_review_count` | Google rating row |
| `price_pp_usd`, `wait_minutes`, `noise_level` | price, wait and noise rows |
| `primary_genre`, `vibe`, `capacity_band`, `crowd_age_band` | music, vibe, crowd size and crowd age rows |
| `google_types` | venue type row (first three) |
| `address`, `google_place_id`, `lat`, `lon` | address row and Maps link |
| `website`, `hours`, `closed` | website row, hours rows, closed banner |

Any field can be missing. `hours` is a dictionary keyed by lowercase weekday name, for example `{"friday": "6 PM–2 AM"}`.

The Maps link is `https://www.google.com/maps/search/?api=1&query=<name>&query_place_id=<place id>`. Without a place id it uses `query=<lat>,<lon>`.

## Endpoint contract

`GET /api/venue?osm_id=node/123`, plus the 7 preferences (`age`, `home_borough`, `primary_genre_pref`, `preferred_vibe`, `crowd_size_pref`, `nightly_budget`, `max_line_wait_min`) when the user has saved them.

200:

```json
{"venue": {"osm_id": "node/123", "name": "Example Bar", "amenity": "bar", "borough": "Manhattan",
           "google_rating": 4.5, "google_review_count": 294, "price_pp_usd": 25, "wait_minutes": 10,
           "noise_level": "Moderate noise", "primary_genre": null, "vibe": "Chill lounge",
           "capacity_band": null, "crowd_age_band": "21-25", "google_types": ["Bar", "Pub"],
           "address": "421 8th Ave, New York, NY 10001", "website": null,
           "hours": {"monday": "10 AM–11 PM"}, "closed": false},
 "match": {"score": 7.3, "recommend": true,
           "reasons": {"good": ["Within your budget"], "watch": ["Crowd averages about 37"]}}}
```

`match` is `null` when no preferences were sent. 404 `{"error": "Unknown venue"}` for an id that does not exist.

## Screen

Route `#/venue?osm_id=…`, a pushed page on top of whichever tab opened it.

- Top: Back control, then the venue name with type and borough underneath, and the large score badge on the right when there is a match.
- Closed banner when the venue is closed.
- Left column (single column on phones): "Why it fits you" card, then the live block.
- Right column: the facts list, with hairline rows (label left, value right), then the source note.
- Bottom bar, always in view above the tab bar: "Open in Maps" (primary) and "Scout this place" (secondary).

The brief's coloured fit bars per factor are not built: the API returns a short list of reasons, not a score per factor, so the card shows that list.
