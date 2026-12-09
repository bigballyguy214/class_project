import { useState } from "react";
import { getJSON, postJSON } from "../api";
import { href } from "../router";
import Segmented from "../ui/Segmented";
import Skeleton from "../ui/Skeleton";
import { EmptyState, ErrorNote } from "../ui/States";
import { useToast } from "../ui/Toast";
import useLoad from "../ui/useLoad";
import "./Admin.css";

// Team page: approve or reject venue owners' claims. Needs the team key (ADMIN_KEY on the server),
// which stays in this tab only (sessionStorage) and is sent as X-Admin-Key.
const KEY = "nightlife.adminKey";
const readKey = () => {
  try {
    return sessionStorage.getItem(KEY) || "";
  } catch {
    return "";
  }
};

export default function Admin() {
  const [key, setKey] = useState(readKey);
  if (!key) return <KeyForm onKey={setKey} />;
  return <Claims adminKey={key} onWrongKey={() => { sessionStorage.removeItem(KEY); setKey(""); }} />;
}

function KeyForm({ onKey }) {
  const [text, setText] = useState("");
  function submit(event) {
    event.preventDefault();
    if (!text.trim()) return;
    try {
      sessionStorage.setItem(KEY, text.trim());
    } catch {
      // Still works for this page view.
    }
    onKey(text.trim());
  }
  return (
    <form className="screen screen-narrow stack" onSubmit={submit}>
      <h1 className="page-title">Review owner claims</h1>
      <p className="meta">For the team. Enter the team key set as ADMIN_KEY on the server.</p>
      <div className="field">
        <label htmlFor="admin-key">Team key</label>
        <input id="admin-key" className="input" type="password" autoComplete="off" value={text}
          onChange={(event) => setText(event.target.value)} />
      </div>
      <button type="submit" className="button button-primary">Open</button>
    </form>
  );
}

const STATUSES = ["pending", "approved", "rejected"];
const statusWord = (status) => status[0].toUpperCase() + status.slice(1);

function Claims({ adminKey, onWrongKey }) {
  const [status, setStatus] = useState("pending");
  const { toast, show } = useToast();
  const headers = { "X-Admin-Key": adminKey };
  const { loading, error, data, retry } = useLoad(() => getJSON("/api/admin/claims", { status }, headers), [status]);

  async function review(claim, next) {
    const note = next === "rejected" ? window.prompt("Why? The owner sees this note.", "We could not confirm you work there.") : null;
    if (next === "rejected" && note === null) return;
    try {
      await postJSON(`/api/admin/claims/${claim.id}`, { status: next, note }, headers);
      show(`${claim.owner_name} is ${next}`);
      retry();
    } catch (problem) {
      show(problem.message);
    }
  }

  if (error === "Wrong team key") {
    return (
      <div className="screen screen-narrow stack">
        <ErrorNote message="That team key is not right." />
        <button type="button" className="button" onClick={onWrongKey}>Try another key</button>
      </div>
    );
  }
  return (
    <section className="screen screen-narrow stack admin">
      <h1 className="page-title">Review owner claims</h1>
      <p className="meta">Check each claim before approving: call the venue's public number and ask for the person,
        or confirm the email is on the venue's own website domain.</p>
      <Segmented label="Show" options={STATUSES} value={status} onChange={setStatus} format={statusWord} />
      {error && <ErrorNote message={error === "Not Found" || error.startsWith("The requested URL") ? "Claim review is off. Set ADMIN_KEY on the server." : error} onRetry={retry} />}
      {loading && !data && <Skeleton height={140} />}
      {data && data.length === 0 && <EmptyState title={`No ${status} claims`} body="New claims show up here." />}
      {data && data.map((claim) => (
        <article key={claim.id} className="card stack admin-claim">
          <div>
            <h2 className="owner-form-title"><a href={href("/venue", { osm_id: claim.osm_id })}>{claim.venue_name}</a></h2>
            <p className="meta">#{claim.id} · sent {new Date(claim.created_at).toLocaleString([], { month: "short", day: "numeric", hour: "numeric", minute: "2-digit" })}</p>
          </div>
          <dl className="admin-facts">
            <div className="row"><dt>Name</dt><dd>{claim.owner_name}</dd></div>
            <div className="row"><dt>Role</dt><dd>{claim.role}</dd></div>
            <div className="row"><dt>Email</dt><dd><a href={`mailto:${claim.email}`}>{claim.email}</a></dd></div>
          </dl>
          <p className="admin-proof">{claim.proof}</p>
          {claim.review_note && <p className="meta">Note: {claim.review_note}</p>}
          {claim.status === "pending" && (
            <div className="admin-actions">
              <button type="button" className="button button-primary" onClick={() => review(claim, "approved")}>Approve</button>
              <button type="button" className="button button-secondary" onClick={() => review(claim, "rejected")}>Reject</button>
            </div>
          )}
        </article>
      ))}
      {toast}
    </section>
  );
}
