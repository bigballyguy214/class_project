// The user's 7 preferences and scout name live in the browser, so there is no login.
const PREFS_KEY = "nightlife.prefs";
const SCOUT_KEY = "nightlife.scout";

export const PREF_FIELDS = [
  "age", "home_borough", "primary_genre_pref", "preferred_vibe",
  "crowd_size_pref", "nightly_budget", "max_line_wait_min",
];

function read(key) {
  try {
    return JSON.parse(localStorage.getItem(key));
  } catch {
    return null;
  }
}

export function loadPrefs() {
  return read(PREFS_KEY) || {};
}

export function savePrefs(prefs) {
  try {
    localStorage.setItem(PREFS_KEY, JSON.stringify(prefs));
  } catch {
    // Private windows can block storage; the app still works for this visit.
  }
}

export function hasPrefs(prefs = loadPrefs()) {
  return PREF_FIELDS.every((field) => prefs[field] !== undefined && prefs[field] !== "");
}

export function loadScoutName() {
  return read(SCOUT_KEY) || "";
}

export function saveScoutName(name) {
  try {
    localStorage.setItem(SCOUT_KEY, JSON.stringify(name));
  } catch {
    // See savePrefs.
  }
}
