function normalizeTagArray(rawItems) {
  if (Array.isArray(rawItems)) return rawItems;
  return rawItems ? [rawItems] : [];
}

export async function fetchLastFmAlbumTopTags({
  artist,
  album,
  apiKey = import.meta.env.VITE_LASTFM_API_KEY,
}) {
  if (!apiKey) {
    throw new Error("Missing VITE_LASTFM_API_KEY");
  }

  const params = new URLSearchParams({
    method: "album.gettoptags",
    api_key: apiKey,
    artist,
    album,
    autocorrect: "1",
    format: "json",
  });

  const res = await fetch(`https://ws.audioscrobbler.com/2.0/?${params}`);
  if (!res.ok) {
    throw new Error(`Last.fm top tags request failed (${res.status})`);
  }

  const data = await res.json();
  return normalizeTagArray(data?.toptags?.tag);
}

export async function fetchLastFmAlbumEnrichment({
  artist,
  album,
  apiKey = import.meta.env.VITE_LASTFM_API_KEY,
}) {
  if (!apiKey) {
    throw new Error("Missing VITE_LASTFM_API_KEY");
  }

  const params = new URLSearchParams({
    method: "album.getinfo",
    api_key: apiKey,
    artist,
    album,
    autocorrect: "1",
    format: "json",
  });

  const res = await fetch(`https://ws.audioscrobbler.com/2.0/?${params}`);
  if (!res.ok) {
    throw new Error(`Last.fm request failed (${res.status})`);
  }

  const data = await res.json();
  const albumInfo = data?.album;
  const infoTags = normalizeTagArray(albumInfo?.tags?.tag);

  let topTags = [];
  try {
    topTags = await fetchLastFmAlbumTopTags({ artist, album, apiKey });
  } catch {
    // Keep album.getInfo tags if getTopTags fails for an album
  }

  // merge info tags first, then broader topTags
  const seenNames = new Set();
  const mergedTags = [];
  for (const tag of [...infoTags, ...topTags]) {
    const key = 
      typeof tag === "string"
        ? tag.trim().toLowerCase()
        : typeof tag?.name === "string"
          ? tag.name.trim().toLowerCase()
          : "";
    if (!key || seenNames.has(key)) continue;
    seenNames.add(key);
    mergedTags.push(tag);
  }

  if (!albumInfo && mergedTags.length === 0) {
    return { listeners: null, tags: [], source: "lastfm"};
  }
  
  return {
    listeners: albumInfo?.listeners ?? null,
    tags: mergedTags,
    source: "lastfm",
  };
}