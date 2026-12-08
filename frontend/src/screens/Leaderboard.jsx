import { getJSON } from "../api";
import { href } from "../router";
import { loadScoutName } from "../prefs";
import Skeleton from "../ui/Skeleton";
import { EmptyState, ErrorNote } from "../ui/States";
import useLoad from "../ui/useLoad";
import SampleTag from "./SampleTag";
import "./Leaderboard.css";

export default function Leaderboard() {
  const { loading, error, data, retry } = useLoad(() => getJSON("/api/leaderboard"), []);
  const me = loadScoutName().trim().toLowerCase();

  return (
    <section className="screen screen-narrow stack">
      <h1 className="page-title">Top scouts</h1>
      {data && data.some((scout) => scout.is_demo) && (
        <p className="meta rank-note">Sample scouts are shown so you can see how Ranks works. Send a report to join them.</p>
      )}

      {loading && !data && (
        <div className="stack" aria-label="Loading">
          {Array.from({ length: 8 }, (_, index) => <Skeleton key={index} height={56} />)}
        </div>
      )}
      {error && <ErrorNote message="We could not load the leaderboard." onRetry={retry} />}
      {data && data.length === 0 && (
        <EmptyState
          title="No reports yet. Be the first scout."
          action={<a className="button button-primary" href={href("/scout")}>Scout a venue</a>}
        />
      )}
      {data && data.length > 0 && (
        <ol className="rank-list">
          {data.map((scout) => <Row key={scout.scout_name} scout={scout} isMe={scout.scout_name.toLowerCase() === me} />)}
        </ol>
      )}

      <p className="meta rank-footer"><a href={href("/owner")}>Own a venue?</a></p>
    </section>
  );
}

function Row({ scout, isMe }) {
  return (
    <li className={`rank-row ${isMe ? "rank-me" : ""}`} aria-current={isMe ? "true" : undefined}>
      <span className={`rank-num num ${scout.rank <= 3 ? "rank-top" : ""}`}>{scout.rank}</span>
      <span className="rank-avatar" aria-hidden="true">{scout.scout_name[0].toUpperCase()}</span>
      <span className="rank-who">
        <span className="rank-line">
          <span className="rank-name">{scout.scout_name}{isMe && <span className="rank-you"> (you)</span>}</span>
          {scout.is_demo && <SampleTag />}
        </span>
        <span className="meta num">{scout.reports} {scout.reports === 1 ? "report" : "reports"}</span>
      </span>
      <span className="rank-points num">{scout.points}<span className="meta"> pts</span></span>
    </li>
  );
}
