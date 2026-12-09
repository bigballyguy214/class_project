import { useEffect, useRef, useState } from "react";
import { getJSON } from "../api";
import { PREF_FIELDS, hasPrefs, loadSaved, prefsQuery } from "../prefs";
import { go, href } from "../router";
import Icon from "../ui/Icon";
import Skeleton from "../ui/Skeleton";
import { EmptyState } from "../ui/States";
import VenueCard from "../ui/VenueCard";
import useLoad from "../ui/useLoad";
import BrowseFilters, { MULTI_FILTERS, SECTIONS, splitValues, useSheet, valueLabel } from "./BrowseFilters";
import "./Browse.css";

const PAGE = 30;
// The server answers "Invalid <field>" when a saved preference is no longer an allowed value.
const stalePrefs = (message) => PREF_FIELDS.some((field) => message === `Invalid ${field}`);
const FILTER_KEYS = SECTIONS.map((section) => section.key);
const SORTS = [
  { value: "match", label: "Match", said: "match" },
  { value: "rating", label: "Rating", said: "rating" },
  { value: "name", label: "Name A to Z", said: "name" },
  { value: "distance", label: "Nearest", said: "distance" },
];

// Loads the first page for a query, and more pages on request. Old results stay on screen if a request fails.
function useBrowseList(query, prefs) {
  const [list, setList] = useState({ items: [], total: null });
  const [loading, setLoading] = useState(true);
  const [loadingMore, setLoadingMore] = useState(false);
  const [error, setError] = useState(null);
  const [attempt, setAttempt] = useState(0);
  const key = JSON.stringify(query);
  const latestKey = useRef(key);
  latestKey.current = key;

  const fetchPage = (offset) => getJSON("/api/browse", { ...query, ...prefs, limit: PAGE, offset });

  useEffect(() => {
    let current = true;
    setLoading(true);
    setError(null);
    fetchPage(0)
      .then((page) => current && setList({ items: page.items, total: page.total }))
      .catch((problem) => current && setError({ message: problem.message, retry: () => setAttempt((n) => n + 1) }))
      .finally(() => current && setLoading(false));
    return () => {
      current = false;
    };
  }, [key, attempt]);

  function showMore() {
    setLoadingMore(true);
    setError(null);
    fetchPage(list.items.length)
      .then((page) => {
        if (latestKey.current === key) setList((old) => ({ items: [...old.items, ...page.items], total: page.total }));
      })
      .catch((problem) => latestKey.current === key && setError({ message: problem.message, retry: showMore }))
      .finally(() => setLoadingMore(false));
  }

  return { ...list, loading, loadingMore, error, showMore };
}

export default function Browse({ params }) {
  // Saved preferences, if any. With them every card gets a match score and the list sorts by match.
  const [prefs] = useState(() => {
    if (!hasPrefs()) return null;
    return prefsQuery();
  });
  const sorts = SORTS.filter((item) => (item.value === "match" ? prefs : item.value === "distance" ? prefs?.lat : true));
  const sort = sorts.some((item) => item.value === params.sort) ? params.sort : sorts[0].value;

  // The URL is the source of truth for filters, search and sort.
  const filters = Object.fromEntries(FILTER_KEYS.map((key) => [key, params[key] || ""]));
  const activeCount = FILTER_KEYS.filter((key) => filters[key]).length;
  const search = (params.q || "").trim().length >= 2 ? params.q.trim() : "";
  // Music and vibe go to the API as one parameter per value.
  const apiFilters = Object.fromEntries(
    Object.entries(filters).map(([key, value]) => [key, MULTI_FILTERS.includes(key) ? splitValues(value) : value])
  );
  // Saved: only the venues saved on this device ("-" when there are none, so the list comes back empty).
  const savedOnly = params.saved === "1";
  const savedIds = savedOnly ? (loadSaved().length ? loadSaved() : ["-"]) : undefined;
  const list = useBrowseList({ ...apiFilters, q: search, sort, ids: savedIds }, prefs);

  const [choices, choicesError] = useChoices();
  const sheet = useSheet();
  const showSkeleton = list.loading && list.items.length === 0; // the skeleton itself fades in after 200 ms

  function paramsWith(changes) {
    return Object.fromEntries(Object.entries({ ...params, ...changes }).filter(([, value]) => value));
  }
  const update = (changes) => go("/browse", paramsWith(changes));
  const clear = (keys) => update(Object.fromEntries(keys.map((key) => [key, ""])));

  // Search box: typing waits 250 ms, and replaces the URL instead of adding a Back step per pause.
  const [text, setText] = useState(params.q || "");
  const inputRef = useRef(null);
  const wantedSearch = text.trim().length >= 2 ? text.trim() : "";
  // Back, a shared link or "Clear filters" changed the URL: show the new text.
  useEffect(() => {
    if ((params.q || "") !== wantedSearch) setText(params.q || "");
  }, [params.q]);
  useEffect(() => {
    const wanted = wantedSearch;
    if (wanted === (params.q || "")) return undefined;
    const timer = setTimeout(() => window.location.replace(href("/browse", paramsWith({ q: wanted }))), 250);
    return () => clearTimeout(timer);
  }, [text]);

  const sortLabel = sorts.find((item) => item.value === sort).said;
  const anythingOn = activeCount > 0 || search !== "" || savedOnly;

  return (
    <div className="screen browse">
      <h1 className="visually-hidden">Browse</h1>

      <div className="browse-search">
        <span className="browse-search-icon"><Icon name="search" /></span>
        <input
          ref={inputRef}
          className="input"
          type="search"
          inputMode="search"
          autoComplete="off"
          aria-label="Search bars and clubs"
          placeholder="Search bars and clubs"
          value={text}
          onChange={(event) => setText(event.target.value)}
        />
        {text && (
          <button
            type="button"
            className="browse-search-clear"
            aria-label="Clear search"
            onClick={() => {
              setText("");
              inputRef.current.focus();
            }}
          >
            <Icon name="x" />
          </button>
        )}
      </div>
      {text.trim().length === 1 && <p className="meta">Type at least 2 letters to search.</p>}

      {/* Phones only: Filters opens the sheet, the other chips open it at their section. */}
      <div className="browse-quick" role="group" aria-label="Filters">
        <button type="button" className={`chip ${activeCount ? "chip-on" : ""}`} aria-haspopup="dialog" onClick={() => sheet.show()}>
          {activeCount ? `Filters (${activeCount})` : "Filters"}
        </button>
        <button type="button" className={`chip ${savedOnly ? "chip-on" : ""}`} aria-pressed={savedOnly}
          onClick={() => update({ saved: savedOnly ? "" : "1" })}>
          <Icon name="heart" size={16} /> Saved
        </button>
        {SECTIONS.map(({ key, name }) => (
          <button
            key={key}
            type="button"
            className={`chip ${filters[key] ? "chip-on" : ""}`}
            aria-haspopup={key === "open" ? undefined : "dialog"}
            aria-pressed={key === "open" ? Boolean(filters.open) : undefined}
            aria-label={key === "open" ? name : `${name}: ${filters[key] ? valueLabel(key, filters[key]) : "any"}`}
            onClick={() => (key === "open" ? update({ open: filters.open ? "" : "1" }) : sheet.show(key))}
          >
            {filters[key] ? valueLabel(key, filters[key]) : name}
          </button>
        ))}
      </div>

      <div className="browse-layout">
        <BrowseFilters
          sheet={sheet}
          choices={choices}
          choicesError={choicesError}
          filters={filters}
          savedOnly={savedOnly}
          onChange={(key, value) => update({ [key]: value })}
          onReset={() => clear(FILTER_KEYS)}
          total={list.total}
        />

        <section className="browse-results" aria-busy={list.loading}>
          {!prefs && (
            <p className="meta browse-prompt">
              <a href={href("/prefs")}>Set your vibe</a> to see match scores.
            </p>
          )}

          <div className="browse-resultline">
            <div>
              {list.total !== null && (
                <p className="browse-count num" role="status">
                  {list.total.toLocaleString()} {list.total === 1 ? "place" : "places"}, sorted by {sortLabel}
                </p>
              )}
              {anythingOn && (
                <button type="button" className="button button-text" onClick={() => clear([...FILTER_KEYS, "q", "saved"])}>
                  Clear filters
                </button>
              )}
            </div>
            <div className="browse-sort">
              <label htmlFor="browse-sort" className="visually-hidden">Sort by</label>
              <select id="browse-sort" className="select" value={sort} onChange={(event) => update({ sort: event.target.value })}>
                {sorts.map((item) => (
                  <option key={item.value} value={item.value}>{item.label}</option>
                ))}
              </select>
            </div>
          </div>

          {list.error && stalePrefs(list.error.message) && (
            // Saved picks the server no longer accepts: retrying cannot help, so send the user to fix them.
            <div className="banner-error browse-error" role="alert">
              <span>Your saved picks are out of date.</span>
              <a className="button button-text" href={href("/prefs")}>Set the vibe</a>
            </div>
          )}
          {list.error && !stalePrefs(list.error.message) && (
            <div className="banner-error browse-error" role="alert">
              <span>{list.error.message}</span>
              <button type="button" className="button button-text" onClick={list.error.retry}>Retry</button>
            </div>
          )}

          {showSkeleton && (
            <ul className="browse-list" aria-hidden="true">
              {Array.from({ length: 6 }, (_, index) => (
                <li key={index}><Skeleton height={112} /></li>
              ))}
            </ul>
          )}

          {list.items.length > 0 && (
            <ul className="browse-list">
              {list.items.map((venue) => (
                <li key={venue.osm_id}><VenueCard venue={venue} reasonLimit={1} /></li>
              ))}
            </ul>
          )}

          {!list.loading && !list.error && list.total === 0 && savedOnly && !loadSaved().length && (
            <EmptyState
              title="Nothing saved yet"
              body="Tap Save on a venue page to keep it here."
            />
          )}
          {!list.loading && !list.error && list.total === 0 && !(savedOnly && !loadSaved().length) && (
            <EmptyState
              title="No venues match"
              body="Check the spelling or clear filters."
              action={
                <button type="button" className="button button-secondary" onClick={() => clear([...FILTER_KEYS, "q", "saved"])}>Clear</button>
              }
            />
          )}

          {list.items.length < (list.total || 0) && (
            <button type="button" className="button button-secondary browse-more" disabled={list.loadingMore} onClick={list.showMore}>
              {list.loadingMore ? "Loading..." : `Show ${Math.min(PAGE, list.total - list.items.length)} more`}
            </button>
          )}
        </section>
      </div>
    </div>
  );
}

// The filter options come from the API so the screen never hard-codes them.
function useChoices() {
  const { data, error } = useLoad(() => getJSON("/api/choices"), []);
  return [data, error];
}
