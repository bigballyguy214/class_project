import { useState } from "react";
import { CHOICES } from "./choices";

const TYPE_CLASS = {
  bar: "type-bar",
  pub: "type-pub",
  nightclub: "type-nightclub",
  biergarten: "type-biergarten",
};

const FIELDS = [
  { name: "age", label: "How old are you?", options: CHOICES.age },
  { name: "home_borough", label: "Where do you live?", options: CHOICES.home_borough },
  {
    name: "primary_genre_pref",
    label: "What music do you want tonight?",
    options: CHOICES.primary_genre_pref,
  },
  { name: "preferred_vibe", label: "What vibe are you looking for?", options: CHOICES.preferred_vibe },
  {
    name: "crowd_size_pref",
    label: "What crowd size do you prefer?",
    options: CHOICES.crowd_size_pref,
  },
  { name: "nightly_budget", label: "What’s your nightly budget?", options: CHOICES.nightly_budget },
  {
    name: "max_line_wait_min",
    label: "How long will you wait in line?",
    options: CHOICES.max_line_wait_min,
    optionLabel: (wait) => `${wait} minutes`,
  },
];

export default function App() {
  const [venues, setVenues] = useState(null);

  async function onSubmit(event) {
    event.preventDefault();
    const rows = await fetch("/api/venues?" + new URLSearchParams(new FormData(event.target))).then(
      (response) => {
        if (!response.ok) throw new Error("Could not score venues");
        return response.json();
      }
    );
    setVenues(rows);
  }

  return (
    <>
      <form onSubmit={onSubmit}>
        {FIELDS.map(({ name, label, options, optionLabel }) => (
          <label key={name}>
            {label}
            <select name={name} required defaultValue="">
              <option value="" disabled>
                Select
              </option>
              {options.map((option) => (
                <option key={option} value={option}>
                  {optionLabel ? optionLabel(option) : option}
                </option>
              ))}
            </select>
          </label>
        ))}
        <button type="submit">Recommend</button>
      </form>
      {venues && venues.length === 0 && <p>No venues to recommend.</p>}
      {venues && venues.length > 0 && (
        <table>
          <thead>
            <tr>
              <th>Name</th>
              <th>Type</th>
              <th>Score</th>
              <th>Recommend</th>
            </tr>
          </thead>
          <tbody>
            {venues.map((row) => (
              <tr key={row.name}>
                <td>{row.name}</td>
                <td>
                  <span className={`venue-type ${TYPE_CLASS[row.amenity] || "type-other"}`}>
                    {row.amenity}
                  </span>
                </td>
                <td>{row.score.toFixed(2)}</td>
                <td>{row.recommend}</td>
              </tr>
            ))}
          </tbody>
        </table>
      )}
    </>
  );
}
