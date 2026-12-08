import { scoreBand } from "../format";

// The model's predicted rating for this user, out of 10. size "lg" shows "8.7" over "/10";
// "sm" (and the default "md") is a small pill with just "8.7". Never a percent.
export default function ScoreBadge({ score, size = "md" }) {
  if (score === null || score === undefined) return null;
  const value = Number(score).toFixed(1);
  const large = size === "lg";
  return (
    <span className={`score score-${scoreBand(score)} ${large ? "score-lg" : "score-sm"}`}
      role="img" aria-label={`Match ${value} out of 10`}>
      <span className="score-value">{value}</span>
      {large && <span className="score-unit">/10</span>}
    </span>
  );
}
