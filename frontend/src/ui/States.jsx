import Icon from "./Icon";

// The three things every screen that loads data must be able to show.
// Prefer <Skeleton> in the shape of the content; Loading is the plain-text fallback.
export function Loading({ label = "Loading" }) {
  return <p className="state-loading" role="status">{label}…</p>;
}

export function ErrorNote({ message, onRetry }) {
  return (
    <div className="banner-error" role="alert">
      <Icon name="alert" />
      <p>{message}</p>
      {onRetry && <button type="button" className="button" onClick={onRetry}>Try again</button>}
    </div>
  );
}

// `action` is any element, usually one or two buttons.
export function EmptyState({ title, body, action }) {
  return (
    <div className="state-empty">
      <h3>{title}</h3>
      {body && <p>{body}</p>}
      {action && <div className="cluster">{action}</div>}
    </div>
  );
}
