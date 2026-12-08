# PRD: Tonight pick and Set the vibe

## Problem

Someone going out in New York has 1,400 open bars, pubs and clubs to choose from and no time to compare them. They want one answer they can trust: where should I go tonight, given my music, my budget, how long I will wait in a line and where I am coming from? The app has to ask a few quick questions once and then show the answer the moment it opens.

## User

A young adult (21 to 62) planning a night out in New York, usually on a phone, usually in a hurry. They have not used the app before the first time, and after that they open it only to see the pick.

## Acceptance criteria

Set the vibe (`#/prefs`):

1. The screen asks exactly 7 questions, each with one answer: music, vibe, crowd size, budget per person, longest line they will wait in, where they are coming from, and age.
2. The options for each question come from the server (`GET /api/choices`), not from the screen's code.
3. Every question already has an answer (age 23, Manhattan, Hip-Hop/R&B, High-energy dance floor, Medium crowd, $40-80, 20 min), so "Show my night" works with one tap.
4. Saved answers are filled in when the screen opens again. A saved answer that is no longer an allowed option falls back to the default.
5. Friendly labels are shown where the raw value reads badly (for example "$$" with "$40 to $80" underneath, "Medium" with "150 to 500 people" underneath, "20 min"). The raw value is what is saved and sent.
6. "Show my night" saves the answers in the browser and opens Tonight. "Reset" puts the 7 defaults back.
7. It works at 360 px wide with no sideways scrolling, and every control can be used with the keyboard.

Tonight (`#/tonight`):

8. On a first visit, with no saved answers, the app opens Set the vibe instead.
9. With saved answers the screen asks the server for the 3 best venues and shows a one-line summary of the answers. Tapping the summary opens Set the vibe.
10. "Your pick tonight" shows the best venue: name, type, borough, price level, the score out of 10, up to 3 reasons from the model, and a strip of facts.
11. The fact strip only contains facts that exist for that venue (Google rating with review count, typical wait, noise). A missing fact is left out. The screen never shows "null" or an empty separator.
12. "Open in Maps" opens Google Maps for that venue in a new tab. "Details" opens the venue profile.
13. "Also good" shows the next 2 venues as compact cards that open their venue profiles.
14. When the server says the best venue is not a recommended match (`recommend` is "no"), the screen says "Nothing is a strong match tonight. This is the closest." above the card.
15. "See all ranked" opens Browse.
16. Loading shows a skeleton in the shape of the pick card, and only if loading takes longer than 200 ms. A failed request shows "We could not score venues right now." with a "Try again" button. An empty answer shows a short message with a button to edit the answers.

## Data needed

Nothing new is stored on the server. The 7 answers live in the browser (`localStorage`, key `nightlife.prefs`), so there is no login. The venues, their real Google Maps facts and the model's score already exist (`venues`, `venue_features`, `venue_real`, `model.py`).

## Endpoint contract

`GET /api/choices` returns the allowed values for each answer (`age`, `home_borough`, `primary_genre_pref`, `preferred_vibe`, `crowd_size_pref`, `nightly_budget`, `max_line_wait_min`) plus the list of boroughs and venue types.

`GET /api/venues` takes the 7 answers as query parameters with exactly those names, plus `limit=3`. It returns the open venues ranked by score, best first:

```json
[{"osm_id": "node/1", "name": "Example Bar", "amenity": "bar", "score": 9.2, "recommend": "yes",
  "borough": "Manhattan", "price_tier": 1, "wait_minutes": 0, "google_rating": 4.3,
  "google_review_count": 252, "noise_level": "Moderate noise",
  "reasons": {"good": ["Plays your music (House/Techno)"], "watch": []}}]
```

Any fact can be `null`. A missing or invalid answer is a 400 with `{"error": "..."}`.

The Maps link is `https://www.google.com/maps/search/?api=1&query=<name>&query_place_id=<place id>`. When the card has no place id the screen searches for the name and borough instead.

## Screen

Set the vibe: a title, one line of help text, then the 7 questions top to bottom with the label above each control. Music, vibe and where you are coming from are wrapping chips. Crowd size, budget and line are segmented controls with one hint line under them. Age is a small minus, number, plus stepper. A bar pinned above the tab bar holds "Show my night" and "Reset". From 768 px up the form sits in a 560 px card and the button ends the card.

Tonight: the summary line, then the pick card (name and big score on top, reasons, fact strip, two buttons), then "Also good" with two compact cards, then "See all ranked". On a phone everything stacks and the pick card fits on the first screen. From 768 px up the pick takes two thirds of the width and the two other venues stack in the last third.
