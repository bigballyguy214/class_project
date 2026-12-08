// One number with a label over it, used on the venue profile and the owner screen.
// A missing value shows a dash; pass 0 when the real count is zero.
export default function StatTile({ label, value, hint }) {
  return (
    <div className="stat">
      <span className="stat-label">{label}</span>
      <span className="stat-value">{value ?? "-"}</span>
      {hint && <span className="stat-hint">{hint}</span>}
    </div>
  );
}
