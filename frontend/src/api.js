// Small fetch helpers. Every failure becomes an Error with a readable message.
async function read(response) {
  const data = await response.json().catch(() => null);
  if (!response.ok) throw new Error((data && data.error) || "Something went wrong. Try again.");
  return data;
}

export function getJSON(path, params = {}) {
  const query = new URLSearchParams();
  for (const [key, value] of Object.entries(params)) {
    if (value !== undefined && value !== null && value !== "") query.set(key, value);
  }
  const text = query.toString();
  return fetch(text ? `${path}?${text}` : path).then(read);
}

export function postJSON(path, body) {
  return fetch(path, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body),
  }).then(read);
}
