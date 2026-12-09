// Small fetch helpers. Every failure becomes an Error with a readable message.
async function read(response) {
  const data = await response.json().catch(() => null);
  if (!response.ok) throw new Error((data && data.error) || "Something went wrong. Try again.");
  return data;
}

// An array value becomes one parameter per item (?genre=A&genre=B).
export function getJSON(path, params = {}, headers = {}) {
  const query = new URLSearchParams();
  for (const [key, value] of Object.entries(params)) {
    for (const item of Array.isArray(value) ? value : [value]) {
      if (item !== undefined && item !== null && item !== "") query.append(key, item);
    }
  }
  const text = query.toString();
  return fetch(text ? `${path}?${text}` : path, { headers }).then(read);
}

export function postJSON(path, body, headers = {}) {
  return fetch(path, {
    method: "POST",
    headers: { "Content-Type": "application/json", ...headers },
    body: JSON.stringify(body),
  }).then(read);
}
