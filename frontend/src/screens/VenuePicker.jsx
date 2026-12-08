import { useEffect, useState } from "react";
import { getJSON } from "../api";
import { titleCase } from "../format";
import Icon from "../ui/Icon";
import "./VenuePicker.css";

// Search box that finds a venue by name. Calls onPick(card) when one is tapped.
export default function VenuePicker({ onPick, label = "Find the venue" }) {
  const [text, setText] = useState("");
  const [found, setFound] = useState({ items: [], loading: false, error: "" });
  const query = text.trim();

  // Wait 250 ms after the last keystroke so we do not search on every letter.
  useEffect(() => {
    if (query.length < 2) {
      setFound({ items: [], loading: false, error: "" });
      return undefined;
    }
    let current = true;
    setFound((previous) => ({ ...previous, loading: true, error: "" }));
    const timer = setTimeout(() => {
      getJSON("/api/browse", { q: query, limit: 6 })
        .then((data) => current && setFound({ items: data.items, loading: false, error: "" }))
        .catch((error) => current && setFound({ items: [], loading: false, error: error.message }));
    }, 250);
    return () => {
      current = false;
      clearTimeout(timer);
    };
  }, [query]);

  // Enter picks the top result, so a keyboard user does not have to tab down.
  function onKeyDown(event) {
    if (event.key !== "Enter") return;
    event.preventDefault();
    if (found.items.length > 0) onPick(found.items[0]);
  }

  let status = "";
  if (found.error) status = found.error;
  else if (query.length < 2) status = "Type at least 2 letters of the name.";
  else if (found.loading) status = "Searching…";
  else if (found.items.length === 0) status = `No venue called "${query}". Check the spelling.`;

  return (
    <div className="venue-picker">
      <div className="field">
        <label htmlFor="venue-search">{label}</label>
        <div className="venue-picker-box">
          <Icon name="search" size={20} />
          <input
            id="venue-search"
            className="input"
            type="search"
            autoComplete="off"
            placeholder="Search by name"
            value={text}
            onChange={(event) => setText(event.target.value)}
            onKeyDown={onKeyDown}
          />
        </div>
      </div>
      {status && <p className={`meta ${found.error ? "venue-picker-error" : ""}`} role="status">{status}</p>}
      {found.items.length > 0 && (
        <ul className="venue-picker-list">
          {found.items.map((venue) => (
            <li key={venue.osm_id}>
              <button type="button" className="venue-picker-row" onClick={() => onPick(venue)}>
                <span className="venue-picker-name">{venue.name}</span>
                <span className="meta">{[titleCase(venue.amenity), venue.borough].filter(Boolean).join(" · ")}</span>
              </button>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
