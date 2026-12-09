import { useState } from "react";
import { getJSON, postJSON } from "../api";
import { titleCase } from "../format";
import { forgetOwnerKey, ownerKey, saveOwnerKey } from "../prefs";
import { go, href } from "../router";
import ChipGroup from "../ui/ChipGroup";
import Icon from "../ui/Icon";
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

// What a verified owner can do, shown before and during verification so the features are clear up front.
const FEATURES = [
  "Post tonight's cover, DJ and offer. Guests see it on your venue page with a Verified badge.",
  "See what scouts reported this week: how busy it was and how long the line ran.",
  "Your Google rating and review count next to the guest reports.",
];

function FeatureList() {
  return (
    <div className="card stack">
      <h2 className="owner-form-title">What venues get</h2>
      <ul className="owner-features">
        {FEATURES.map((text) => (
          <li key={text}><Icon name="check" size={16} />{text}</li>
        ))}
      </ul>
      <p className="meta">Posting needs a quick check that you work at the venue. It is free.</p>
    </div>
  );
}

export default function Owner({ params }) {
  const osmId = params.osm_id;
  const { toast, show } = useToast();
  const [keyVersion, setKeyVersion] = useState(0); // bumps when this browser's owner key changes
  const { loading, error, data, retry } = useLoad(
    () => (osmId
      ? getJSON("/api/owner", { osm_id: osmId }, keyHeader(osmId)).then((owner) => ({ ...owner, osmId }))
      : Promise.resolve(null)),
    [osmId, keyVersion]
  );
  // Ignore data left over from a previous venue while the new one loads.
  const current = data && data.osmId === osmId ? data : null;
  const claim = current?.claim;
  const verified = claim?.status === "approved";

  function startOver() {
    forgetOwnerKey(osmId);
    setKeyVersion((n) => n + 1);
  }

  return (
    <section className="screen screen-narrow stack owner">
      <div className="owner-head">
        <div>
          <p className="section-label">For venues</p>
          <h1 className="page-title">{current ? current.venue.name : "Manage your venue"}</h1>
          {current && (
            <p className="meta">{[titleCase(current.venue.amenity), current.venue.borough].filter(Boolean).join(" · ")}</p>
          )}
          {verified && (
            <p className="owner-verified"><Icon name="badge" size={16} /> Verified owner · {claim.owner_name}</p>
          )}
        </div>
        {current && <a className="button-text" href={href("/owner")}>Change</a>}
      </div>

      {!osmId && (
        <>
          <FeatureList />
          <VenuePicker label="Find your venue" onPick={(venue) => go("/owner", { osm_id: venue.osm_id })} />
        </>
      )}
      {osmId && loading && !current && <Skeleton height={160} />}
      {osmId && error && <ErrorNote message={error} onRetry={retry} />}
      {current && (
        <>
          {!claim && (
            <>
              <FeatureList />
              <ClaimForm key={osmId} osmId={osmId} venueName={current.venue.name}
                onSent={() => setKeyVersion((n) => n + 1)} show={show} />
            </>
          )}
          {claim?.status === "pending" && <PendingNote claim={claim} onStartOver={startOver} />}
          {claim?.status === "rejected" && <RejectedNote claim={claim} onStartOver={startOver} />}

          <h2 className="section-label">This week</h2>
          <Stats venue={current.venue} stats={current.stats} />
          {current.stats.sample_reports_7d > 0 && (
            <p className="meta">
              Includes {current.stats.sample_reports_7d} sample {current.stats.sample_reports_7d === 1 ? "report" : "reports"}.
            </p>
          )}
          {verified && <UpdateForm key={osmId} osmId={osmId} onPosted={retry} show={show} />}
          {verified && <RegularsForm key={`r-${osmId}`} osmId={osmId} regulars={current.regulars || {}} show={show} />}
          <section className="stack">
            <h2 className="section-label">Live now</h2>
            {current.update ? (
              <UpdateCard update={current.update} />
            ) : (
              <p className="meta">No update is live. Guests see nothing from you until a verified owner posts one.</p>
            )}
          </section>
        </>
      )}
      <p className="meta owner-team-link"><a href={href("/admin")}>Team: review owner claims</a></p>
      {toast}
    </section>
  );
}

const WEEK = ["monday", "tuesday", "wednesday", "thursday", "friday", "saturday", "sunday"];

// Weekly regulars: pick a day, write what happens every week, save. An empty note removes that day.
function RegularsForm({ osmId, regulars, show }) {
  const [saved, setSaved] = useState(regulars);
  const [day, setDay] = useState("friday");
  const [note, setNote] = useState(regulars.friday || "");
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");

  function pickDay(next) {
    setDay(next);
    setNote(saved[next] || "");
    setMessage("");
  }

  async function save(event) {
    event.preventDefault();
    setBusy(true);
    setMessage("");
    try {
      const next = await postJSON("/api/owner/regulars", { osm_id: osmId, weekday: day, note: note.trim() }, keyHeader(osmId));
      setSaved(next);
      show(note.trim() ? `Saved for every ${day[0].toUpperCase()}${day.slice(1)}` : "Removed");
    } catch (error) {
      setMessage(error.message);
    }
    setBusy(false);
  }

  return (
    <form className="card stack" onSubmit={save} noValidate>
      <h2 className="owner-form-title">Every week</h2>
      <p className="meta">Things that happen every week, like a DJ night or happy hour. Guests see tonight's on your page.</p>
      <Segmented label="Day" options={WEEK} value={day} onChange={pickDay} format={(value) => value.slice(0, 2).toUpperCase()} />
      <div className="field">
        <label htmlFor="regular-note">Every {day[0].toUpperCase() + day.slice(1)}</label>
        <input id="regular-note" className="input" value={note} maxLength={120}
          placeholder="For example: House DJs from 10 PM, $6 beers until 11"
          onChange={(event) => setNote(event.target.value)} />
      </div>
      {message && <p className="banner-error" role="alert">{message}</p>}
      <button type="submit" className="button button-secondary" disabled={busy || note.trim() === (saved[day] || "")}>
        {busy ? "Saving..." : note.trim() ? "Save" : "Remove this day"}
      </button>
      {Object.keys(saved).length > 0 && (
        <ul className="owner-regulars">
          {WEEK.filter((value) => saved[value]).map((value) => (
            <li key={value} className="row"><span>{value[0].toUpperCase() + value.slice(1)}</span><span>{saved[value]}</span></li>
          ))}
        </ul>
      )}
    </form>
  );
}

const keyHeader = (osmId) => (ownerKey(osmId) ? { "X-Owner-Key": ownerKey(osmId) } : {});
const ROLES = ["Owner", "General manager", "Marketing or events", "Other staff"];

function ClaimForm({ osmId, venueName, onSent, show }) {
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [role, setRole] = useState(null);
  const [proof, setProof] = useState("");
  const [sending, setSending] = useState(false);
  const [message, setMessage] = useState("");

  async function send(event) {
    event.preventDefault();
    if (sending) return;
    setSending(true);
    setMessage("");
    try {
      const answer = await postJSON("/api/owner/claims", {
        osm_id: osmId, owner_name: name.trim(), email: email.trim(), role, proof: proof.trim(),
      });
      saveOwnerKey(osmId, answer.key);
      show("Sent. We will check it and verify you.");
      onSent();
    } catch (error) {
      setMessage(error.message);
    }
    setSending(false);
  }

  return (
    <form className="card stack" onSubmit={send} noValidate>
      <h2 className="owner-form-title">Verify that you run {venueName}</h2>
      <div className="field">
        <label htmlFor="claim-name">Your name</label>
        <input id="claim-name" className="input" value={name} maxLength={60} autoComplete="name"
          onChange={(event) => setName(event.target.value)} />
      </div>
      <div className="field">
        <label htmlFor="claim-email">Work email</label>
        <input id="claim-email" className="input" type="email" value={email} maxLength={120} autoComplete="email"
          onChange={(event) => setEmail(event.target.value)} />
        <p className="field-hint">An address on the venue's own website domain is quickest to check.</p>
      </div>
      <ChipGroup label="Your role" options={ROLES} value={role} onChange={setRole} />
      <div className="field">
        <label htmlFor="claim-proof">How can we check you work there?</label>
        <textarea id="claim-proof" className="input owner-proof" value={proof} maxLength={300} rows={3}
          placeholder="For example: call the bar and ask for me, or see my name on the venue's website."
          onChange={(event) => setProof(event.target.value)} />
      </div>
      {message && <p className="banner-error" role="alert">{message}</p>}
      <button type="submit" className="button button-primary" disabled={sending}>
        {sending ? "Sending..." : "Send for verification"}
      </button>
      <p className="meta">Verification is saved in this browser. Use the same browser to post later.</p>
    </form>
  );
}

function PendingNote({ claim, onStartOver }) {
  const sent = new Date(claim.created_at).toLocaleDateString([], { month: "short", day: "numeric" });
  return (
    <div className="card stack owner-status">
      <h2 className="owner-form-title">We are checking your claim</h2>
      <p>Sent by {claim.owner_name} on {sent}. Once you are verified, the update form appears here.</p>
      <button type="button" className="button button-text owner-start-over" onClick={onStartOver}>Start over</button>
    </div>
  );
}

function RejectedNote({ claim, onStartOver }) {
  return (
    <div className="card stack owner-status">
      <h2 className="owner-form-title">We could not verify you</h2>
      {claim.review_note && <p>{claim.review_note}</p>}
      <button type="button" className="button button-secondary" onClick={onStartOver}>Try again</button>
    </div>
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
      }, keyHeader(osmId));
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
