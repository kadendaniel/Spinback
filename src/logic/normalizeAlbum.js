const VIBE_TAGS = new Set([
  "ambient",
  "atmospheric",
  "beautiful",
  "chill",
  "chillout",
  "cinematic",
  "dark",
  "dreamy",
  "driving",
  "emotional",
  "energetic",
  "euphoric",
  "experimental",
  "funky",
  "groovy",
  "haunting",
  "intimate",
  "introspective",
  "late-night",
  "lo-fi",
  "melancholic",
  "moody",
  "nostalgic",
  "poignant",
  "psychedelic",
  "soaring",
  "spacey",
  "synth",
  "upbeat",
  "warm",
]);
// Genres/subgenres that should stay in `genre` rather than crowding `vibes`
// unless explicitly listed in VIBE_TAGS
const GENRE_ONLY_TAGS = new Set([
  "electronic",
  "electronica",
  "dance",
  "house",
  "techno",
  "trance",
  "poptron",
  "hip-hop",
  "hip hop",
  "rap",
  "rock",
  "indie",
  "alternative",
  "pop",
  "r&b",
  "soul",
  "jazz",
  "funk",
  "metal",
  "punk",
  "folk",
  "classical",
  "soundtrack",
]);

function cleanString(value, fallback = "") {
    if (typeof value !== "string") return fallback;
    const trimmed = value.trim();
    return trimmed.length > 0 ? trimmed : fallback;
}

function cleanTagList(tags = []) {
  if (!Array.isArray(tags)) return [];
  return [
    ...new Set(
      tags
        .map((tag) => {
          if (typeof tag === "string") return tag;
          if (tag && typeof tag.name === "string") return tag.name;
          return "";
        })
        .map((t) => t.trim().toLowerCase())
        .filter(Boolean)
    ),
  ];
}

function parseListenerCount(value) {
  if (typeof value === "number") {
    return Number.isFinite(value) && value > 0 ? value : null;
  }
  if (typeof value === "string") {
    const parsed = Number(value.replace(/,/g, "").trim());
    return Number.isFinite(parsed) && parsed > 0 ? parsed : null;
  }
  return null;
}

export function listenersToTier(
  listeners,
  { highThreshold = 250_000, mediumThreshold = 25_000 } = {}
) {
  const count = parseListenerCount(listeners);
  if (count === null) return "medium";
  if (count >= highThreshold) return "high";
  if (count >= mediumThreshold) return "medium";
  return "low";
}

/**
 * Normalizes an external album + Last.fm enrichment into Spinback's schema,
 * deriving `recognitionTier` directly from Last.fm listener count.
 */
export function normalizeExternalAlbum({
  sourceAlbum,
  enrichment = {},
  similarArtists = [],
}) {
  const id = cleanString(
    sourceAlbum?.id ?? enrichment.id,
    `custom-${Date.now()}`
  );
  
  const title = cleanString(
    sourceAlbum?.title ?? enrichment.title,
    "Untitled Album"
  );

  const artist = cleanString(
    sourceAlbum?.artist ?? enrichment.artist,
    "Unknown Artist"
  );

  const artistLower = artist.toLowerCase();
  const titleLower = title.toLowerCase();

  const rawTags = cleanTagList([
    ...(Array.isArray(enrichment.tags) ? enrichment.tags : []),
    ...(Array.isArray(enrichment.vibes) ? enrichment.vibes : []),
  ]).filter(
    (tag) =>
      tag !== artistLower &&
      tag !== titleLower &&
      !/^\d{4}$/.test(tag)
  );

  const explicitGenres = Array.isArray(enrichment.genres)
    ? cleanTagList(enrichment.genres)
    : [];
  
  const matchedGenres = rawTags.filter((tag) => GENRE_ONLY_TAGS.has(tag));

  const primaryGenre =
    cleanString(enrichment.genre, "").toLowerCase() ||
    explicitGenres[0] ||
    matchedGenres[0] ||
    rawTags.find((tag) => !VIBE_TAGS.has(tag)) ||
    "general"; 

  const genres = [
    ...new Set([
      ...(primaryGenre !== "general" ? [primaryGenre] : []),
      ...explicitGenres,
      ...matchedGenres
    ]),
  ].slice(0, 4);

  const genreSet = new Set(genres);

  const vibes = rawTags
    .filter((tag) => VIBE_TAGS.has(tag) && !genreSet.has(tag))
    .slice(0, 5);

  const recognitionTier = ["high", "medium", "low"].includes(
    enrichment.recognitionTier
  )
    ? enrichment.recognitionTier
    : listenersToTier(enrichment.listeners);

  /**
  const validTiers = new Set(["high", "medium", "low"]);
  const recognitionTier = validTiers.has(enrichment.recognitionTier)
    ? enrichment.recognitionTier
    : listenersToTier(enrichment.listeners);
  */

  const safeSimilarArtists = Array.isArray(similarArtists)
    ? [...new Set(similarArtists.map((a) => cleanString(a)).filter(Boolean))]
    : [];
  const releaseDate =
    typeof sourceAlbum?.releaseDate === "string" ? sourceAlbum.releaseDate : null;
    
  return {
    id,
    title,
    artist,
    artworkUrl: sourceAlbum?.artworkUrl ?? null,
    itunesUrl: sourceAlbum?.itunesUrl ?? null,
    releaseDate,
    year: releaseDate?.slice(0, 4) ?? null,
    genre: primaryGenre,
    genres,
    vibes,
    recognitionTier,
    similarArtists: safeSimilarArtists,
    source: enrichment.source ?? "lastfm-enriched",
  }; 
}