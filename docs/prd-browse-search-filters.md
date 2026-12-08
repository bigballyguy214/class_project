# PRD: Browse, search and filters

## Problem

The Tonight screen shows a ranked list for one set of preferences. A person who already has a place in mind ("is Output any good?") or wants to look around a neighborhood has no way to do that. They need to search by name and narrow the 1,500 venues by borough, music, vibe, price and type of place.

## User

A young adult planning a night out in New York who either knows part of a venue name or wants to explore ("Brooklyn, house music, under $$"). They may or may not have saved their preferences yet.

## Acceptance criteria

1. Typing at least 2 characters of a venue name shows only venues whose name contains that text, ignoring case.
2. Choosing a borough, a music genre, a vibe, a price level (1 to 4) or a type of place (bar, pub, nightclub, biergarten) narrows the list. Several filters together narrow it further (all must match).
3. Closed venues never appear.
4. With no saved preferences the list is sorted by Google rating, best first. Venues with no rating come last, and ties go to the venue with more reviews. Rating and review count are only shown when they exist.
5. With saved preferences each card also shows the match score, the yes/no recommendation and the reasons, and the list is sorted by match by default.
6. The person can switch the sort between match (only when preferences are saved), rating and name (A to Z).
7. The screen shows how many venues match ("37 venues") and loads 30 at a time with a "Show more" button, up to the end of the list.
8. When nothing matches, the screen says so and offers to clear the filters. Loading and error states are visible.
9. Tapping a card opens that venue's profile.
10. Bad input (a filter value that does not exist, a search shorter than 2 characters, a limit above 100) gets a clear error and not a silent empty list.

## Data needed

Nothing new is stored. The endpoint filters the venues already loaded by `db.all_venues()` (the joined `venues`, `venue_features` and `venue_real` tables, cached for 60 seconds). Scores come from `model.score_venue()` and the 7 preferences from `prefs.optional_user()`.

## Endpoint contract

`GET /api/browse`

All query parameters are optional.

| Parameter | Meaning |
|---|---|
| `q` | Name contains (case-insensitive). At least 2 characters after trimming. A blank value is ignored. |
| `borough` | Exact match with a borough present in the data (see `/api/choices` `boroughs`). |
| `genre` | Exact match with `primary_genre`; one of the genre choices. |
| `vibe` | Exact match with `vibe`; one of the vibe choices. |
| `price` | Whole number 1 to 4, matches `price_tier`. |
| `amenity` | Exact match with `amenity` (see `/api/choices` `amenities`). |
| `sort` | `match`, `rating` or `name`. Default is `match` when preferences are sent, otherwise `rating`. `match` without preferences is a 400. |
| `limit` | 1 to 100, default 30. |
| `offset` | 0 or more, default 0. |
| the 7 preferences | `age`, `home_borough`, `primary_genre_pref`, `preferred_vibe`, `crowd_size_pref`, `nightly_budget`, `max_line_wait_min`. Send all 7 or none; a partial set is a 400. |

Response, 200:

```json
{"total": 26,
 "items": [{"osm_id": "node/1", "name": "Example Bar", "amenity": "bar", "borough": "Queens",
            "primary_genre": "House/Techno", "vibe": "Chill lounge", "capacity_band": "Medium (150-500)",
            "price_tier": 2, "wait_minutes": 10, "google_rating": 4.5, "google_review_count": 812,
            "price_pp_usd": 25, "score": 8.42, "recommend": "yes",
            "reasons": {"good": ["Plays your music (House/Techno)"], "watch": []}}]}
```

`total` is the number of matches before `limit` and `offset`. Without preferences `score`, `recommend` and `reasons` are `null`. Without Google data `google_rating`, `google_review_count` and `price_pp_usd` are `null`.

Errors are `{"error": "..."}` with status 400, for example `{"error": "Invalid genre"}`.

## Screen

Route `#/browse`, built in `frontend/src/screens/Browse.jsx` (the filter panel is in `BrowseFilters.jsx`).

**Layout, top to bottom (phone):**

1. A search field, "Search bars and clubs", with a clear button. Typing waits 250 ms, and the search starts at 2 characters. One character shows "Type at least 2 letters to search."
2. A row of chips that scrolls sideways: "Filters (n)", then Borough, Music, Vibe, Price and Type. Each chip opens the filter sheet at its section and shows the chosen value once one is set.
3. With no saved preferences, a one-line link "Set your vibe to see match scores." that goes to the preferences screen.
4. A result line such as "214 places, sorted by match", a "Clear filters" link while any filter or search is on, and a sort select with the sorts the backend supports: Match (only with saved preferences), Rating and Name A to Z.
5. A list of venue cards. The first 30 load with the page, and a "Show 30 more" button adds the next page with `offset`.

**Filters.** Borough, Music, Vibe, Price ($ to $$$$) and Type are each single choice, and tapping the chosen option again clears it. The options come from `GET /api/choices`. A note under Music says "Music is known for about 1 in 4 venues." On phones the filters are a bottom sheet that closes on Esc or a tap on the backdrop, keeps Tab inside the sheet, and returns focus to the chip that opened it. The sheet footer has "Show N places" (N is the live count) and "Reset". From 768px wide the same controls sit in a 240 px panel on the left of the list, and the chip row is hidden. Cards go to two columns from 1024px.

**URL.** Filters, search text and sort live in the hash, for example `#/browse?borough=Brooklyn&q=irish&sort=name`, so Back and shared links work. Each filter change adds a history step. Typing in the search field replaces the current step, so Back is not filled with half-typed words.

**With and without preferences.** With all 7 preferences saved, they are sent on every request. Cards show the match score and one reason, and the default sort is match. Without them, the default sort is Google rating and cards show no score.

**States.**

- Loading: 6 skeleton cards, shown after 200 ms.
- Empty: "No venues match" with "Check the spelling or clear filters." and a Clear button.
- Error: a banner with the message and a Retry button. The last results stay on screen.

**Not built.** The brief's sorts "Price low to high" and "Shortest wait" are left out because the endpoint does not offer them. The Type section lists the 4 types the data has, so it has no "Show all".
