import { useState } from "react";
import { getJSON } from "../api";
import { pricePerPerson, titleCase, wait } from "../format";
import { hasPrefs, isSaved, loadPrefs, prefsQuery, toggleSaved } from "../prefs";
import { go, href } from "../router";
import Icon from "../ui/Icon";
import Reasons from "../ui/Reasons";
import ScoreBadge from "../ui/ScoreBadge";
import Skeleton from "../ui/Skeleton";
import { ErrorNote } from "../ui/States";
import { useToast } from "../ui/Toast";
import useLoad from "../ui/useLoad";
import VenuePhoto from "../ui/VenuePhoto";
import VenueLive from "./VenueLive";
import "./VenueProfile.css";

const DAYS = ["monday", "tuesday", "wednesday", "thursday", "friday", "saturday", "sunday"];

// Send the user's picks along when they have set them, so the answer includes a match.
function loadVenue(osmId) {
  const prefs = loadPrefs();
  const picks = hasPrefs(prefs) ? prefsQuery(prefs) : {};
  return getJSON("/api/venue", { osm_id: osmId, ...picks }).catch((error) => {
    // Saved picks that are no longer valid should not hide the venue: load it without a match.
    if (!error.message.startsWith("Invalid")) throw error;
    return getJSON("/api/venue", { osm_id: osmId });
  });
}

function goBack() {
  if (window.history.length > 1) window.history.back();
  else go("/browse");
}

function mapsUrl(venue) {
  const base = "https://www.google.com/maps/search/?api=1&query=";
  if (venue.google_place_id) {
    return `${base}${encodeURIComponent(venue.name)}&query_place_id=${encodeURIComponent(venue.google_place_id)}`;
  }
  return `${base}${venue.lat},${venue.lon}`;
}


function ratingText(venue) {
  if (!venue.google_rating) return "";
  const count = venue.google_review_count ? ` (${venue.google_review_count.toLocaleString()} reviews)` : "";
  return `${venue.google_rating.toFixed(1)}${count}`;
}

function ageText(band) {
  if (!band) return "";
  return band === "mixed" ? "Mixed ages" : `${band.replace("-", " to ")} years`;
}

// Some stored websites have no scheme (or a typo like "https.//"), so rebuild a clean link.
function Website({ url }) {
  const name = url.replace(/^https?[.:]\/*/, "").replace(/\/$/, "");
  return <a href={`https://${name}`} target="_blank" rel="noopener noreferrer">{name.replace(/^www\./, "")}</a>;
}

// One label and value. No value means "Not listed", never a hidden row.
function Fact({ label, children }) {
  return (
    <div className="row">
      <dt>{label}</dt>
      <dd>{children || <span className="vp-missing">Not listed</span>}</dd>
    </div>
  );
}

function Facts({ venue, today }) {
  const [weekOpen, setWeekOpen] = useState(false);
  const types = (venue.google_types || []).slice(0, 3).join(", ");
  return (
    <div className="card">
      <h2 className="section-label">The facts</h2>
      <dl className="vp-facts">
        <Fact label="Google rating">{ratingText(venue)}</Fact>
        <Fact label="Price">{pricePerPerson(venue.price_pp_usd)}</Fact>
        <Fact label="Typical wait">{wait(venue.wait_minutes)}</Fact>
        <Fact label="Noise">{venue.noise_level}</Fact>
        <Fact label="Music">{venue.primary_genre}</Fact>
        <Fact label="Vibe">{venue.vibe}</Fact>
        <Fact label="Crowd size">{venue.capacity_band}</Fact>
        <Fact label="Crowd age">{ageText(venue.crowd_age_band)}</Fact>
        <Fact label="Venue type">{types}</Fact>
        <Fact label="Address">
          {venue.address && (
            <a href={mapsUrl(venue)} target="_blank" rel="noopener noreferrer">{venue.address}</a>
          )}
        </Fact>
        {venue.website && <Fact label="Website"><Website url={venue.website} /></Fact>}
        <Fact label="Hours">
          {venue.hours && (
            <span className="vp-hours-cell">
              <strong>{venue.hours[today] || "Not listed"}</strong>
              <button type="button" className="button button-text" aria-expanded={weekOpen} onClick={() => setWeekOpen(!weekOpen)}>
                {weekOpen ? "Hide week" : "Show week"}
              </button>
            </span>
          )}
        </Fact>
      </dl>
      {weekOpen && venue.hours && (
        <ul className="vp-week">
          {DAYS.map((day) => (
            <li key={day} className="row">
              <span>{titleCase(day)}</span>
              {day === today ? <strong>{venue.hours[day] || "Not listed"}</strong> : <span>{venue.hours[day] || "Not listed"}</span>}
            </li>
          ))}
        </ul>
      )}
      <p className="meta vp-source">
        Rating, price, wait and noise come from Google reviews. Music and vibe are tagged from what reviewers wrote.
      </p>
    </div>
  );
}

function FitCard({ match }) {
  if (!match) {
    if (hasPrefs()) return null;
    return (
      <div className="card stack">
        <h2 className="section-label">Why it fits you</h2>
        <p>Set your picks to see how well this place fits you.</p>
        <a className="button button-text vp-prompt-link" href={href("/prefs")}>Set the vibe</a>
      </div>
    );
  }
  const empty = match.reasons.good.length + match.reasons.watch.length === 0;
  return (
    <div className="card">
      <h2 className="section-label">Why it fits you</h2>
      {empty ? <p className="meta">Nothing stands out either way.</p> : <Reasons reasons={match.reasons} />}
    </div>
  );
}

// Save to this device, and share a link (the phone's share sheet, or copy the link where there is none).
function SaveShare({ venue }) {
  const [saved, setSaved] = useState(() => isSaved(venue.osm_id));
  const { toast, show } = useToast();
  const link = `${window.location.origin}/${href("/venue", { osm_id: venue.osm_id })}`;

  async function share() {
    if (navigator.share) {
      try {
        await navigator.share({ title: venue.name, text: `${venue.name} on Nightlife Autopilot`, url: link });
      } catch {
        // Closing the share sheet is not an error.
      }
      return;
    }
    try {
      await navigator.clipboard.writeText(link);
      show("Link copied");
    } catch {
      show("Could not copy the link");
    }
  }

  return (
    <div className="vp-save-share">
      <button type="button" className={`chip ${saved ? "chip-on" : ""}`} aria-pressed={saved}
        onClick={() => {
          const on = toggleSaved(venue.osm_id);
          setSaved(on);
          show(on ? "Saved. Find it under Browse, Saved." : "Removed from saved");
        }}>
        <Icon name="heart" size={16} /> {saved ? "Saved" : "Save"}
      </button>
      <button type="button" className="chip" onClick={share}>
        <Icon name="share" size={16} /> Share
      </button>
      {toast}
    </div>
  );
}

function VenueSkeleton() {
  return (
    <div className="vp-skeleton">
      <span className="visually-hidden" role="status">Loading venue</span>
      <Skeleton height={64} />
      <Skeleton lines={6} />
    </div>
  );
}

export default function VenueProfile({ params }) {
  const { loading, error, data, retry } = useLoad(() => loadVenue(params.osm_id), [params.osm_id]);

  if (error) {
    return (
      <div className="screen vp stack">
        <ErrorNote message="Could not load this venue." onRetry={retry} />
        <button type="button" className="button" onClick={goBack}>Back</button>
      </div>
    );
  }
  if (loading || !data) {
    return <div className="screen vp"><VenueSkeleton /></div>;
  }

  const { venue, match, tonight } = data;
  const subtitle = [titleCase(venue.amenity), venue.borough].filter(Boolean).join(" · ");
  return (
    <div className="screen vp stack">
      <button type="button" className="button button-text vp-back" onClick={goBack}>
        <Icon name="back" size={20} /> Back
      </button>
      <VenuePhoto venue={venue} size="hero" />
      <header className="vp-head">
        <div>
          <h1 className="page-title">{venue.name}</h1>
          {subtitle && <p className="meta">{subtitle}</p>}
          {!venue.closed && tonight.label && (
            <p className={`vp-tonight ${tonight.open ? "hours-open" : "hours-closed"}`}>{tonight.label}</p>
          )}
        </div>
        {match && <ScoreBadge score={match.score} size="lg" />}
      </header>
      <SaveShare key={venue.osm_id} venue={venue} />
      {venue.closed && <p className="banner-error" role="alert">Google lists this venue as permanently closed.</p>}
      <div className="vp-grid">
        <div className="stack">
          <FitCard match={match} />
          <VenueLive osmId={venue.osm_id} />
        </div>
        <Facts venue={venue} today={tonight.day} />
      </div>
      <p className="meta vp-links">
        <a href={mapsUrl(venue)} target="_blank" rel="noopener noreferrer">See more photos on Google Maps</a>
        {" · "}
        <a href={href("/owner", { osm_id: venue.osm_id })}>Own or manage this place?</a>
      </p>
      <div className="sticky-actions">
        <a className="button button-primary" href={mapsUrl(venue)} target="_blank" rel="noopener noreferrer">
          Open in Maps
        </a>
        {!venue.closed && (
          <a className="button button-secondary" href={href("/scout", { osm_id: venue.osm_id })}>Scout this place</a>
        )}
      </div>
    </div>
  );
}
