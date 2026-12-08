import { useEffect, useState } from "react";
import { getJSON, postJSON } from "../api";
import { titleCase } from "../format";
import { go, href } from "../router";
import { loadScoutName, saveScoutName } from "../prefs";
import ChipGroup from "../ui/ChipGroup";
import Icon from "../ui/Icon";
import Segmented from "../ui/Segmented";
import { Loading } from "../ui/States";
import useLoad from "../ui/useLoad";
import { COVER_BUCKETS, coverText } from "./VenueLive";
import VenuePicker from "./VenuePicker";
import "./Scout.css";

const DANCING = ["none", "some", "lots"];
const DANCING_WORDS = { none: "None", some: "Some", lots: "Lots" };
// The four line answers are stored as one number inside each range.
const LINES = [0, 5, 20, 45];
const LINE_WORDS = { 0: "None", 5: "Under 10", 20: "10 to 30", 45: "30+" };

const crowdEnds = (
  <span className="scout-ends"><span>Empty</span><span>Packed</span></span>
);

// Tapping the chosen answer again clears it, for the two optional questions.
const toggle = (setter) => (value) => setter((current) => (current === value ? null : value));

export default function Scout({ params }) {
  const osmId = params.osm_id;
  const venue = useLoad(() => (osmId ? getJSON("/api/venue", { osm_id: osmId }) : Promise.resolve(null)), [osmId]);
  const choices = useLoad(() => getJSON("/api/choices"), []);

  const [name, setName] = useState(loadScoutName);
  const [crowd, setCrowd] = useState(null);
  const [dancing, setDancing] = useState(null);
  const [line, setLine] = useState(null);
  const [cover, setCover] = useState(null);
  const [genre, setGenre] = useState(null);
  const [sending, setSending] = useState(false);
  const [problem, setProblem] = useState(null); // { message, canRetry }
  const [result, setResult] = useState(null);
  // Moving to another venue, or tapping the Scout tab, clears the last confirmation.
  useEffect(() => setResult(null), [osmId]);

  // Ignore a venue left over from a previous pick while the new one loads.
  const chosen = venue.data && venue.data.venue.osm_id === osmId ? venue.data.venue : null;
  const ready = chosen && name.trim().length > 0 && crowd !== null && dancing !== null && line !== null;
  const points = cover !== null && genre ? 15 : 10;

  async function submit(event) {
    event.preventDefault();
    if (!ready || sending) return;
    setSending(true);
    setProblem(null);
    try {
      const scout = name.trim();
      const body = { osm_id: osmId, scout_name: scout, crowd, dancing, line_minutes: line, cover_usd: cover, genre };
      setResult(await postJSON("/api/reports", body));
      saveScoutName(scout);
    } catch (error) {
      const repeat = /already reported/i.test(error.message);
      setProblem({
        message: repeat ? "You already reported this venue in the last 10 minutes. Try another venue." : error.message,
        canRetry: !repeat,
      });
    }
    setSending(false);
  }

  function scoutAnother() {
    setCrowd(null);
    setDancing(null);
    setLine(null);
    setCover(null);
    setGenre(null);
    setProblem(null);
    setResult(null);
    go("/scout");
  }

  if (result) return <Done result={result} onAgain={scoutAnother} />;

  return (
    <form className="screen screen-narrow stack scout" onSubmit={submit} noValidate>
      <div>
        <h1 className="page-title">Scout a venue</h1>
        <p className="meta">Ten seconds. Tell people what it is like right now.</p>
      </div>

      {chosen ? (
        <div className="row scout-venue">
          <div>
            <strong>{chosen.name}</strong>
            <p className="meta">{[titleCase(chosen.amenity), chosen.borough].filter(Boolean).join(" · ")}</p>
          </div>
          <a className="button-text" href={href("/scout")}>Change</a>
        </div>
      ) : osmId && venue.loading ? (
        <Loading label="Loading venue" />
      ) : (
        <>
          {osmId && <p className="banner-error" role="alert">We could not find that venue. Search for it below.</p>}
          <VenuePicker label="Which venue?" onPick={(picked) => go("/scout", { osm_id: picked.osm_id })} />
        </>
      )}

      <div className="field">
        <label htmlFor="scout-name">Your scout name</label>
        <input
          id="scout-name"
          className="input"
          value={name}
          maxLength={24}
          autoComplete="nickname"
          placeholder="Shown on the leaderboard"
          onChange={(event) => setName(event.target.value)}
        />
      </div>

      <Segmented label="Crowd right now" options={[1, 2, 3, 4, 5]} value={crowd} onChange={setCrowd} format={String} hint={crowdEnds} />
      <Segmented label="Dancing?" options={DANCING} value={dancing} onChange={setDancing} format={(value) => DANCING_WORDS[value]} />
      <Segmented label="Line" options={LINES} value={line} onChange={setLine} format={(value) => LINE_WORDS[value]} />
      <Segmented
        label="Cover (optional)"
        options={COVER_BUCKETS}
        value={cover}
        onChange={toggle(setCover)}
        format={coverText}
        hint="Tap again to skip."
      />
      {choices.data && (
        <ChipGroup
          label="Music playing (optional)"
          options={choices.data.primary_genre_pref}
          value={genre}
          onChange={toggle(setGenre)}
        />
      )}
      <p className="meta">Add both cover and music for 15 points instead of 10.</p>

      <div className="sticky-actions scout-actions">
        {problem && (
          <p className="banner-error" role="alert">
            {problem.message}
            {problem.canRetry && <span> Your answers are kept.</span>}
          </p>
        )}
        {!ready && <p className="meta">Pick a venue and answer name, crowd, dancing and line to send.</p>}
        <button type="submit" className="button button-primary scout-submit" disabled={!ready || sending}>
          <span>{sending ? "Sending..." : problem && problem.canRetry ? "Try again" : "Submit report"}</span>
          <span className="num">+{points} pts</span>
        </button>
      </div>
    </form>
  );
}

function Done({ result, onAgain }) {
  return (
    <section className="screen screen-narrow">
      <div className="card stack scout-done">
        <span className="scout-done-icon"><Icon name="check" size={28} /></span>
        <h1 className="page-title num">+{result.points} points</h1>
        <p className="num">{result.total_points} points in total</p>
        <p className="scout-rank num">You're #{result.rank}</p>
        <div className="cluster scout-done-buttons">
          <button type="button" className="button button-primary" onClick={onAgain}>Scout another</button>
          <a className="button button-secondary" href={href("/ranks")}>See leaderboard</a>
        </div>
      </div>
    </section>
  );
}
