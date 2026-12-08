// How values are worded on screen, in one place.
export const price = (tier) => (tier ? "$".repeat(tier) : "");
export const pricePerPerson = (usd) => (usd ? `About $${Math.round(usd)} per person` : "");
export const wait = (minutes) =>
  minutes === null || minutes === undefined ? "" : minutes < 3 ? "No line" : `About ${Math.round(minutes)} min line`;
export const rating = (value, count) => (value ? `${value.toFixed(1)} on Google${count ? ` (${count.toLocaleString()})` : ""}` : "");
// Bands follow the decision rule: "great" is at or above the recommend line (9.08 out of 10).
export const scoreBand = (score) => (score >= 9.08 ? "great" : score >= 8.6 ? "good" : "low");
export const titleCase = (text) => (text ? text[0].toUpperCase() + text.slice(1) : "");
