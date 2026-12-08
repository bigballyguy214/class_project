import { useState } from "react";
import { getJSON, postJSON } from "../api";
import { titleCase } from "../format";
import { go, href } from "../router";
import Segmented from "../ui/Segmented";
import StatTile from "../ui/StatTile";
import Skeleton from "../ui/Skeleton";
import { ErrorNote } from "../ui/States";
import { useToast } from "../ui/Toast";
import useLoad from "../ui/useLoad";
import { COVER_BUCKETS, UpdateCard, coverText } from "./VenueLive";
import VenuePicker from "./VenuePicker";
import "./Owner.css";

const HOURS = [3, 6, 12];

export default function Owner({ params }) {
  const osmId = params.osm_id;
  const { toast, show } = useToast();
  const { loading, error, data, retry } = useLoad(
    () => (osmId ? getJSON("/api/owner", { osm_id: osmId }).then((owner) => ({ ...owner, osmId })) : Promise.resolve(null)),
    [osmId]
  );
  // Ignore data left over from a previous venue while the new one loads.
  const current = data && data.osmId === osmId ? data : null;

  return (
    <section className="screen screen-narrow stack owner">
      <div className="owner-head">
        <div>
          <p className="section-label">Owner view</p>
          <h1 className="page-title">{current ? current.venue.name : "Venue owners"}</h1>
          {current && (
            <p className="meta">{[titleCase(current.venue.amenity), current.venue.borough].filter(Boolean).join(" · ")}</p>
          )}
        </div>
        {current && <a className="button-text" href={href("/owner")}>Change</a>}
      </div>
      <p className="meta">No login in this class version: anyone can post an update.</p>

      {!osmId && <VenuePicker label="Find your venue" onPick={(venue) => go("/owner", { osm_id: venue.osm_id })} />}
      {osmId && loading && !current && <Skeleton height={160} />}
      {osmId && error && <ErrorNote message={error} onRetry={retry} />}
      {current && (
        <>
          <Stats venue={current.venue} stats={current.stats} />
          {current.stats.sample_reports_7d > 0 && (
            <p className="meta">
              Includes {current.stats.sample_reports_7d} sample {current.stats.sample_reports_7d === 1 ? "report" : "reports"}.
            </p>
          )}
          <UpdateForm key={osmId} osmId={osmId} onPosted={retry} show={show} />
          <section className="stack">
            <h2 className="section-label">Live now</h2>
            {current.update ? (
              <UpdateCard update={current.update} />
            ) : (
              <p className="meta">No update is live. Guests see nothing from you until you post one.</p>
            )}
          </section>
        </>
      )}
      {toast}
    </section>
  );
}

function Stats({ venue, stats }) {
  const quiet = stats.reports_7d === 0;
  const none = quiet ? "No reports yet this week" : undefined;
  return (
    <div className="owner-stats">
      <StatTile label="Scout reports (7 days)" value={stats.reports_7d} hint={none} />
      <StatTile label="Average crowd (1 to 5)" value={quiet ? "-" : stats.avg_crowd_7d} hint={none} />
      <StatTile label="Average line (min)" value={quiet ? "-" : stats.avg_line_7d} hint={none} />
      <StatTile
        label="Google rating"
        value={venue.google_rating ? venue.google_rating.toFixed(1) : "Not listed"}
        hint={venue.google_review_count ? `${venue.google_review_count.toLocaleString()} reviews` : undefined}
      />
    </div>
  );
}

function UpdateForm({ osmId, onPosted, show }) {
  const [cover, setCover] = useState(null);
  const [dj, setDj] = useState("");
  const [offer, setOffer] = useState("");
  const [hours, setHours] = useState(6);
  const [posting, setPosting] = useState(false);
  const [message, setMessage] = useState("");
  const filled = cover !== null || dj.trim() !== "" || offer.trim() !== "";

  async function post(event) {
    event.preventDefault();
    if (!filled || posting) return;
    setPosting(true);
    setMessage("");
    try {
      await postJSON("/api/owner/updates", {
        osm_id: osmId, cover_usd: cover, dj: dj.trim(), offer: offer.trim(), hours_valid: hours,
      });
      setCover(null);
      setDj("");
      setOffer("");
      show(`Update is live for ${hours} hours`);
      onPosted();
    } catch (error) {
      setMessage(error.message);
    }
    setPosting(false);
  }

  return (
    <form className="card stack" onSubmit={post} noValidate>
      <h2 className="owner-form-title">Post tonight's update</h2>
      <Segmented
        label="Cover (optional)"
        options={COVER_BUCKETS}
        value={cover}
        onChange={(value) => setCover(cover === value ? null : value)}
        format={coverText}
        hint="Tap again to skip."
      />
      <div className="field">
        <label htmlFor="owner-dj">DJ or act (optional)</label>
        <input id="owner-dj" className="input" value={dj} maxLength={60} onChange={(event) => setDj(event.target.value)} />
      </div>
      <div className="field">
        <label htmlFor="owner-offer">Offer (optional)</label>
        <input id="owner-offer" className="input" value={offer} maxLength={120} onChange={(event) => setOffer(event.target.value)} />
        <p className="meta num owner-count" aria-live="polite">{offer.length}/120</p>
      </div>
      <Segmented label="Live for" options={HOURS} value={hours} onChange={setHours} format={(value) => `${value} hours`} />
      {message && <p className="banner-error" role="alert">{message}</p>}
      {!filled && <p className="meta">Add a cover, a DJ or an offer to post.</p>}
      <button type="submit" className="button button-primary" disabled={!filled || posting}>
        {posting ? "Posting..." : "Post update"}
      </button>
    </form>
  );
}
