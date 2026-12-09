// The user's preferences, priorities and scout name live in the browser, so there is no login.
const PREFS_KEY = "nightlife.prefs";
const SCOUT_KEY = "nightlife.scout";
const OWNER_KEYS = "nightlife.ownerKeys";
const SAVED_KEY = "nightlife.saved";

export const PREF_FIELDS = [
  "age", "home_borough", "primary_genre_pref", "preferred_vibe",
  "crowd_size_pref", "nightly_budget", "max_line_wait_min",
];
// Music and vibe hold one or more picks.
export const MULTI_FIELDS = ["primary_genre_pref", "preferred_vibe"];

// What the user can prioritize: the API parameter and how it reads on screen.
export const PRIORITIES = [
  { key: "music", param: "w_music", label: "Music" },
  { key: "vibe", param: "w_vibe", label: "Vibe" },
  { key: "crowd", param: "w_crowd", label: "Crowd size and age" },
  { key: "price", param: "w_price", label: "Staying in budget" },
  { key: "line", param: "w_line", label: "Short line" },
  { key: "distance", param: "w_distance", label: "Close to me" },
  { key: "rating", param: "w_rating", label: "Google rating" },
];
export const PRIORITY_WORDS = { 0: "Don't mind", 1: "Normal", 2: "Top" };

function read(key) {
  try {
    return JSON.parse(localStorage.getItem(key));
  } catch {
    return null;
  }
}

function write(key, value) {
  try {
    localStorage.setItem(key, JSON.stringify(value));
  } catch {
    // Private windows can block storage; the app still works for this visit.
  }
}

// Picks saved before music and vibe allowed several values hold a single string: wrap it in a list.
export function loadPrefs() {
  const saved = read(PREFS_KEY) || {};
  for (const field of MULTI_FIELDS) {
    if (typeof saved[field] === "string") saved[field] = [saved[field]];
  }
  return saved;
}

export function savePrefs(prefs) {
  write(PREFS_KEY, prefs);
}

export function hasPrefs(prefs = loadPrefs()) {
  return PREF_FIELDS.every((field) => {
    const value = prefs[field];
    return Array.isArray(value) ? value.length > 0 : value !== undefined && value !== "";
  });
}

// The query parameters the API needs to score venues for this user: the 7 picks plus any priority that is not normal.
export function prefsQuery(prefs = loadPrefs()) {
  const query = Object.fromEntries(PREF_FIELDS.map((field) => [field, prefs[field]]));
  const priorities = prefs.priorities || {};
  for (const { key, param } of PRIORITIES) {
    if (priorities[key] !== undefined && priorities[key] !== 1) query[param] = priorities[key];
  }
  if (prefs.location) {
    query.lat = prefs.location.lat;
    query.lon = prefs.location.lon;
  }
  return query;
}

export function loadScoutName() {
  return read(SCOUT_KEY) || "";
}

export function saveScoutName(name) {
  write(SCOUT_KEY, name);
}

// Owner verification keys, one per venue this browser has claimed.
export function ownerKey(osmId) {
  return (read(OWNER_KEYS) || {})[osmId] || "";
}

export function saveOwnerKey(osmId, key) {
  write(OWNER_KEYS, { ...(read(OWNER_KEYS) || {}), [osmId]: key });
}

export function forgetOwnerKey(osmId) {
  const keys = read(OWNER_KEYS) || {};
  delete keys[osmId];
  write(OWNER_KEYS, keys);
}

// Saved venues: a list of osm ids, newest first.
export function loadSaved() {
  const saved = read(SAVED_KEY);
  return Array.isArray(saved) ? saved : [];
}

export function isSaved(osmId) {
  return loadSaved().includes(osmId);
}

// Adds or removes the venue; returns whether it is saved now.
export function toggleSaved(osmId) {
  const saved = loadSaved();
  const on = !saved.includes(osmId);
  write(SAVED_KEY, on ? [osmId, ...saved].slice(0, 200) : saved.filter((id) => id !== osmId));
  return on;
}
