import { useEffect, useState } from "react";
import { getJSON } from "../api";
import { price, titleCase } from "../format";
import { PRIORITIES, hasPrefs, loadPrefs, prefsQuery } from "../prefs";
import { href } from "../router";
import Icon from "../ui/Icon";
import Reasons from "../ui/Reasons";
import ScoreBadge from "../ui/ScoreBadge";
import Skeleton from "../ui/Skeleton";
import { EmptyState, ErrorNote } from "../ui/States";
import VenueCard from "../ui/VenueCard";
import VenuePhoto from "../ui/VenuePhoto";
import useLoad from "../ui/useLoad";
import { lineText, rangeText } from "./Preferences";
import "./Tonight.css";

// "House/Techno or Disco/Funk, Chill lounge, $40 to $80, 20 min line, from Brooklyn · Top: Music"
function summary(prefs) {
  const text = [
    prefs.primary_genre_pref.join(" or "),
    prefs.preferred_vibe.join(" or "),
    rangeText(prefs.nightly_budget),
    `${lineText(prefs.max_line_wait_min)} line`,
    prefs.location ? "near you" : `from ${prefs.home_borough}`,
  ].join(", ");
  const top = PRIORITIES.filter(({ key }) => prefs.priorities?.[key] === 2).map(({ label }) => label);
  return top.length ? `${text} · Top: ${top.join(", ")}` : text;
}

// "Loud, but you can still talk" -> "Loud"; "Moderate noise" -> "Moderate"
const noiseWord = (text) => text.split(",")[0].replace(/ noise$/i, "");

// Only facts that exist. A missing fact is left out, never shown as "null".
function factsFor(venue) {
  const facts = [];
  if (venue.tonight_hours) facts.push(["Tonight", venue.tonight_hours.replace(/^Open until /, "Until ")]);
  if (venue.google_rating) {
    const count = venue.google_review_count ? ` (${venue.google_review_count.toLocaleString()})` : "";
    facts.push(["Google rating", `${venue.google_rating.toFixed(1)}${count}`]);
  }
  if (venue.wait_minutes !== null && venue.wait_minutes !== undefined) {
    facts.push(["Typical wait", venue.wait_minutes < 3 ? "No line" : `~${Math.round(venue.wait_minutes)} min`]);
  }
  if (venue.noise_level) facts.push(["Noise", noiseWord(venue.noise_level)]);
  return facts.slice(0, 3); // one row on a phone
}

// Without the Google place id we search by name and borough.
function mapsUrl(venue) {
  const base = "https://www.google.com/maps/search/?api=1&query=";
  const name = encodeURIComponent(venue.google_place_id ? venue.name : `${venue.name}, ${venue.borough || "New York"}`);
  return venue.google_place_id ? `${base}${name}&query_place_id=${venue.google_place_id}` : `${base}${name}`;
}

function TopPick({ venue }) {
  const line = [titleCase(venue.amenity), venue.borough, price(venue.price_tier)].filter(Boolean).join(" · ");
  const facts = factsFor(venue);
  return (
    <article className="card top-pick">
      <VenuePhoto venue={venue} size="hero" />
      <div className="top-pick-head">
        <div>
          <h2 className="top-pick-name">{venue.name}</h2>
          {line && <p className="meta">{line}</p>}
        </div>
        <ScoreBadge score={venue.score} size="lg" />
      </div>
      <Reasons reasons={venue.reasons} limit={3} />
      {facts.length > 0 && (
        <dl className="fact-strip">
          {facts.map(([label, value]) => (
            <div key={label} className="fact">
              <dt className="meta">{label}</dt>
              <dd className="num">{value}</dd>
            </div>
          ))}
        </dl>
      )}
      <div className="top-pick-actions">
        <a className="button button-primary" href={mapsUrl(venue)} target="_blank" rel="noopener noreferrer">
          Open in Maps
        </a>
        <a className="button button-secondary" href={href("/venue", { osm_id: venue.osm_id })}>Details</a>
      </div>
    </article>
  );
}

// The skeleton only appears if loading takes longer than 200 ms, so quick loads do not flash.
function useAfterDelay(active, ms) {
  const [late, setLate] = useState(false);
  useEffect(() => {
    if (!active) {
      setLate(false);
      return undefined;
    }
    const timer = setTimeout(() => setLate(true), ms);
    return () => clearTimeout(timer);
  }, [active, ms]);
  return late;
}

function PickSkeleton() {
  return (
    <div className="card top-pick" aria-hidden="true">
      <div className="stack">
        <Skeleton height={28} />
        <Skeleton height={16} />
        <Skeleton lines={3} />
        <Skeleton height={44} />
      </div>
    </div>
  );
}

function Picks({ prefs }) {
  // fit=1 asks for venues that have the user's music or vibe and stay inside their budget and line limit.
  const query = { fit: 1, limit: 3, ...prefsQuery(prefs) };
  const { loading, error, data, retry } = useLoad(() => getJSON("/api/venues", query), [JSON.stringify(query)]);
  const showSkeleton = useAfterDelay(loading, 200);

  // Saved picks that are no longer valid (the server answers "Invalid ...") go back to the picks screen.
  if (error && error.startsWith("Invalid")) return <SendToPrefs />;

  const [top, ...others] = data || [];
  return (
    <div className="screen tonight">
      <a className="vibe-summary" href={href("/prefs")}>
        <span>{summary(prefs)}</span>
        <Icon name="pencil" size={16} />
      </a>

      {error && <ErrorNote message="We could not score venues right now." onRetry={retry} />}
      {loading && showSkeleton && <PickSkeleton />}
      {data && !top && (
        <EmptyState
          title="No venues to show right now."
          body="Try again in a moment, or change your picks."
          action={<a className="button" href={href("/prefs")}>Edit your picks</a>}
        />
      )}

      {top && (
        <div className="tonight-grid">
          <section className="tonight-main" aria-labelledby="pick-label">
            <h2 className="section-label" id="pick-label">Your pick tonight</h2>
            {top.fits === false && (
              <p className="tonight-note">Nothing matches all your picks. These are the closest.</p>
            )}
            {top.fits !== false && top.recommend === "no" && (
              <p className="tonight-note">Nothing is a strong match tonight. This is the closest.</p>
            )}
            <TopPick venue={top} />
          </section>
          {others.length > 0 && (
            <section className="tonight-alt" aria-labelledby="alt-label">
              <h2 className="section-label" id="alt-label">Also good</h2>
              <div className="stack">
                {others.map((venue) => <VenueCard key={venue.osm_id} venue={venue} reasonLimit={1} />)}
              </div>
            </section>
          )}
        </div>
      )}

      {top && <a className="button button-text see-all" href={href("/browse")}>See all ranked</a>}
    </div>
  );
}

// replace() instead of go(): the Back button must not bounce a new visitor straight back here.
function SendToPrefs() {
  useEffect(() => {
    window.location.replace(href("/prefs"));
  }, []);
  return null;
}

export default function Tonight() {
  const prefs = loadPrefs();
  // First visit: nothing saved yet, so ask for the 7 picks first.
  if (!hasPrefs(prefs)) return <SendToPrefs />;
  return <Picks prefs={prefs} />;
}
