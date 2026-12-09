import { getJSON } from "../api";
import Icon from "../ui/Icon";
import useLoad from "../ui/useLoad";
import SampleTag from "./SampleTag";
import "./VenueLive.css";

// Cover is picked from four buckets, stored as one number inside each bucket.
export const COVER_BUCKETS = [0, 5, 15, 25];
const COVER_WORDS = { 0: "Free", 5: "Under $10", 15: "$10 to $20", 25: "$20+" };
export const coverText = (usd) => COVER_WORDS[usd] ?? `$${usd}`;

export function ago(minutes) {
  if (minutes < 1) return "Just now";
  if (minutes < 60) return `${minutes} min ago`;
  if (minutes < 1440) return `${Math.floor(minutes / 60)} h ago`;
  return `${Math.floor(minutes / 1440)} d ago`;
}

const DANCING = { none: "No dancing", some: "Some dancing", lots: "Lots of dancing" };
const lineText = (minutes) => (minutes === 0 ? "No line" : `Line about ${minutes} min`);

// The owner's latest update. Shown on the venue profile and in the owner's "Live now" preview.
export function UpdateCard({ update }) {
  // Later today shows as a time ("11:30 PM"); anything further off also names the day ("Thu 11:30 PM").
  const ends = new Date(update.expires_at);
  const soon = ends - Date.now() < 18 * 60 * 60 * 1000;
  const until = ends.toLocaleString([], soon ? { hour: "numeric", minute: "2-digit" } : { weekday: "short", hour: "numeric", minute: "2-digit" });
  return (
    <div className="card live-card">
      <p className="live-title">
        Owner update
        {update.verified && <span className="live-verified"><Icon name="badge" size={16} /> Verified</span>}
        {update.is_demo && <SampleTag />}
      </p>
      <p className="meta">Posted {ago(update.minutes_ago).toLowerCase()} · live until {until}</p>
      {update.cover_usd !== null && (
        <p className="row"><span>Cover</span><span>{coverText(update.cover_usd)}</span></p>
      )}
      {update.dj && <p className="row"><span>DJ or act</span><span className="live-value">{update.dj}</span></p>}
      {update.offer && <p className="row"><span>Offer</span><span className="live-value">{update.offer}</span></p>}
    </div>
  );
}

function ReportList({ reports }) {
  return (
    <div className="card live-card">
      <p className="live-title">Scouted by guests</p>
      <ul className="live-reports">
        {reports.map((report, index) => (
          <li key={index}>
            <p>{`Crowd ${report.crowd} of 5 · ${DANCING[report.dancing]} · ${lineText(report.line_minutes)}`}</p>
            <p className="meta">
              {[
                report.cover_usd !== null && `Cover ${coverText(report.cover_usd).toLowerCase()}`,
                report.genre,
                `${ago(report.minutes_ago)} by ${report.scout_name}`,
              ].filter(Boolean).join(" · ")}
              {report.is_demo && <SampleTag />}
            </p>
          </li>
        ))}
      </ul>
    </div>
  );
}

const WEEK = ["monday", "tuesday", "wednesday", "thursday", "friday", "saturday", "sunday"];
const dayName = (day) => day[0].toUpperCase() + day.slice(1);

// The owner's weekly regulars, tonight's first.
function Regulars({ regulars, tonight }) {
  const days = WEEK.filter((day) => regulars[day]);
  const ordered = [...days.filter((day) => day === tonight), ...days.filter((day) => day !== tonight)];
  return (
    <div className="card live-card">
      <p className="live-title">Every week <span className="live-verified"><Icon name="badge" size={16} /> From the venue</span></p>
      <ul className="live-regulars">
        {ordered.map((day) => (
          <li key={day} className="row">
            <span>{day === tonight ? <strong>Tonight</strong> : `${dayName(day)}s`}</span>
            <span className="live-value">{regulars[day]}</span>
          </li>
        ))}
      </ul>
    </div>
  );
}

// "Tonight" block for the venue profile. Draws nothing unless there is real data,
// and nothing while loading or on error, so it can never break the page around it.
export default function VenueLive({ osmId }) {
  const owner = useLoad(() => getJSON("/api/owner", { osm_id: osmId }), [osmId]);
  const reports = useLoad(() => getJSON("/api/reports", { osm_id: osmId }), [osmId]);
  const update = owner.data ? owner.data.update : null;
  const regulars = (owner.data && owner.data.regulars) || {};
  const hasRegulars = Object.keys(regulars).length > 0;
  const list = reports.data || [];
  if (!update && list.length === 0 && !hasRegulars) return null;
  return (
    <section className="stack" aria-label="Tonight">
      <h2 className="section-label">Tonight</h2>
      {update && <UpdateCard update={update} />}
      {hasRegulars && <Regulars regulars={regulars} tonight={owner.data.tonight_day} />}
      {list.length > 0 && <ReportList reports={list} />}
    </section>
  );
}
