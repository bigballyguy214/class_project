import Icon from "./Icon";

// Why the model scored a venue the way it did, in plain words. Good reasons come first;
// `limit` caps the total shown.
export default function Reasons({ reasons, limit }) {
  if (!reasons) return null;
  const all = [
    ...(reasons.good || []).map((text) => ({ text, kind: "good", icon: "check" })),
    ...(reasons.watch || []).map((text) => ({ text, kind: "watch", icon: "alert" })),
  ];
  const shown = limit === undefined || limit === null ? all : all.slice(0, limit);
  if (shown.length === 0) return null;
  return (
    <ul className="reasons">
      {shown.map((reason) => (
        <li key={reason.text} className={`reason reason-${reason.kind}`}>
          <Icon name={reason.icon} />
          <span>{reason.text}</span>
        </li>
      ))}
    </ul>
  );
}
