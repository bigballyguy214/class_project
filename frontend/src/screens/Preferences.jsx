import { useState } from "react";
import { getJSON } from "../api";
import { MULTI_FIELDS, PRIORITIES, PRIORITY_WORDS, loadPrefs, savePrefs } from "../prefs";
import { go } from "../router";
import ChipGroup, { MultiChipGroup } from "../ui/ChipGroup";
import Icon from "../ui/Icon";
import Segmented from "../ui/Segmented";
import Skeleton from "../ui/Skeleton";
import { ErrorNote } from "../ui/States";
import useLoad from "../ui/useLoad";
import "./Preferences.css";

// Picks that work straight away, so "Show my night" is never disabled.
const DEFAULTS = {
  age: 23,
  home_borough: "Manhattan",
  primary_genre_pref: ["Hip-Hop/R&B"],
  preferred_vibe: ["High-energy dance floor"],
  crowd_size_pref: "Medium (150-500)",
  nightly_budget: "$40-80",
  max_line_wait_min: 20,
};

// Friendly wording for raw values. The raw value is always what gets saved and sent.
// "$40-80" -> "$40 to $80"
export const rangeText = (raw) => String(raw).replace(/-(\d)/, " to $$$1");
// "Medium (150-500)" -> "Medium"
const crowdName = (raw) => raw.replace(/ \(.*\)/, "");
// "Medium (150-500)" -> "150 to 500 people"
function crowdHint(raw) {
  const inside = raw.match(/\((.*)\)/);
  if (!inside) return "";
  const text = inside[1].replace("-", " to ");
  return `${text[0].toUpperCase()}${text.slice(1)} people`;
}
export const lineText = (minutes) => `${minutes} min`;

const DEFAULT_PRIORITIES = Object.fromEntries(PRIORITIES.map(({ key }) => [key, 1]));

// Saved picks win, but only if they are still allowed options. Saved priorities fill in over the defaults.
function startValues(choices) {
  const saved = loadPrefs();
  const values = {};
  for (const key of Object.keys(DEFAULTS)) {
    if (MULTI_FIELDS.includes(key)) {
      const kept = (saved[key] || []).filter((option) => choices[key].includes(option));
      values[key] = kept.length ? kept : DEFAULTS[key];
    } else {
      values[key] = choices[key].includes(saved[key]) ? saved[key] : DEFAULTS[key];
    }
  }
  const priorities = { ...DEFAULT_PRIORITIES };
  for (const { key } of PRIORITIES) {
    if ([0, 1, 2].includes(saved.priorities?.[key])) priorities[key] = saved.priorities[key];
  }
  values.priorities = priorities;
  values.location = saved.location || null;
  return values;
}

// Optional exact location, rounded to about 100 m and kept only in this browser.
// With it, "Close to me" uses real distance instead of the borough.
function LocationToggle({ value, onChange }) {
  const [status, setStatus] = useState("");
  function locate() {
    if (!navigator.geolocation) {
      setStatus("This browser cannot share a location.");
      return;
    }
    setStatus("Finding you...");
    navigator.geolocation.getCurrentPosition(
      (position) => {
        const { latitude, longitude } = position.coords;
        if (latitude < 40.3 || latitude > 41.2 || longitude < -74.6 || longitude > -73.4) {
          setStatus("You look outside New York, so we will use your borough instead.");
          return;
        }
        onChange({ lat: Number(latitude.toFixed(3)), lon: Number(longitude.toFixed(3)) });
        setStatus("");
      },
      () => setStatus("We could not get your location. Your borough still works."),
      { timeout: 10000, maximumAge: 600000 }
    );
  }
  return (
    <div className="prefs-location">
      {value ? (
        <>
          <p className="prefs-location-on"><Icon name="map" size={16} /> Using your exact location for distance</p>
          <button type="button" className="button button-text" onClick={() => onChange(null)}>Stop using it</button>
        </>
      ) : (
        <button type="button" className="button button-secondary" onClick={locate}>
          <Icon name="map" size={16} /> Use my exact location
        </button>
      )}
      {status && <p className="field-hint" role="status">{status}</p>}
      {!value && <p className="field-hint">Optional. Ranks by real distance. It stays on this device.</p>}
    </div>
  );
}

// "What matters most": one row per factor, Don't mind / Normal / Top.
function PriorityRows({ value, onChange }) {
  return (
    <fieldset className="prefs-priorities">
      <legend>What matters most to you?</legend>
      <p className="field-hint">Top counts three times as much. Don't mind leaves it out of your match.</p>
      {PRIORITIES.map(({ key, label }) => (
        <Segmented key={key} label={label} options={[0, 1, 2]} value={value[key]}
          onChange={(level) => onChange({ ...value, [key]: level })} format={(level) => PRIORITY_WORDS[level]} />
      ))}
    </fieldset>
  );
}

function AgeStepper({ ages, value, onChange }) {
  const first = ages[0];
  const last = ages[ages.length - 1];
  return (
    <div className="row prefs-age">
      <span id="age-label">Age</span>
      <div className="stepper" role="group" aria-labelledby="age-label">
        <button type="button" aria-label="One year younger" disabled={value <= first} onClick={() => onChange(value - 1)}>
          &minus;
        </button>
        <output className="num" aria-live="polite">{value}</output>
        <button type="button" aria-label="One year older" disabled={value >= last} onClick={() => onChange(value + 1)}>
          +
        </button>
      </div>
    </div>
  );
}

function PrefsForm({ choices }) {
  const [values, setValues] = useState(() => startValues(choices));
  const set = (key) => (value) => setValues((previous) => ({ ...previous, [key]: value }));

  function submit(event) {
    event.preventDefault();
    savePrefs(values);
    go("/tonight");
  }

  const budget = choices.nightly_budget;
  return (
    <form className="prefs-form" onSubmit={submit}>
      <div className="prefs-fields">
        <MultiChipGroup label="Music you like" options={choices.primary_genre_pref} value={values.primary_genre_pref}
          onChange={set("primary_genre_pref")} min={1} hint="Pick as many as you like." />
        <MultiChipGroup label="Vibe" options={choices.preferred_vibe} value={values.preferred_vibe}
          onChange={set("preferred_vibe")} min={1} hint="Pick one or more." />
        <Segmented label="Crowd size" options={choices.crowd_size_pref} value={values.crowd_size_pref}
          onChange={set("crowd_size_pref")} format={crowdName} hint={crowdHint(values.crowd_size_pref)} />
        <Segmented label="Budget per person" options={budget} value={values.nightly_budget}
          onChange={set("nightly_budget")} format={(option) => "$".repeat(budget.indexOf(option) + 1)}
          hint={rangeText(values.nightly_budget)} />
        <Segmented label="Longest line you will wait in" options={choices.max_line_wait_min}
          value={values.max_line_wait_min} onChange={set("max_line_wait_min")} format={lineText} />
        <ChipGroup label="Where are you coming from?" options={choices.home_borough} value={values.home_borough}
          onChange={set("home_borough")} />
        <LocationToggle value={values.location} onChange={set("location")} />
        <AgeStepper ages={choices.age} value={values.age} onChange={set("age")} />
        <PriorityRows value={values.priorities} onChange={set("priorities")} />
      </div>
      <div className="sticky-actions">
        <button type="submit" className="button button-primary">Show my night</button>
        <button type="button" className="button button-text" onClick={() => setValues({ ...DEFAULTS, priorities: DEFAULT_PRIORITIES, location: null })}>
          Reset
        </button>
      </div>
    </form>
  );
}

export default function Preferences() {
  const { loading, error, data, retry } = useLoad(() => getJSON("/api/choices"), []);
  return (
    <div className="screen screen-narrow prefs-screen">
      <h1 className="page-title">Set the vibe</h1>
      <p className="meta prefs-subtitle">7 quick picks, then what matters most. Change them any time.</p>
      {error && <ErrorNote message="We could not load the options." onRetry={retry} />}
      {loading && <div className="stack"><Skeleton height={44} /><Skeleton height={44} /><Skeleton height={44} /></div>}
      {data && <div className="prefs-card"><PrefsForm choices={data} /></div>}
    </div>
  );
}
