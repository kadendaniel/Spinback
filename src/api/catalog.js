export async function searchAlbums(term, { signal } = {}) {
  const params = new URLSearchParams({ term });
  const response = await fetch(`/api/albums/search?${params}`, { signal });

  let payload;
  try {
    payload = await response.json();
  } catch {
    throw new Error("The album search returned an unreadable response.");
  }

  if (!response.ok) {
    throw new Error(payload?.error ?? `Album search failed (${response.status}).`);
  }
  if (!Array.isArray(payload?.albums)) {
    throw new Error("The album search returned invalid results.");
  }

  return payload.albums;
}
