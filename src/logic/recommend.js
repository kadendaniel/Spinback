import albums from '../data/albums.json'

// returns new array of albums from allAlbums that exclude 
// listened to albums and the seed album 
export function getEligibleAlbums(allAlbums, seedAlbum, listenedIds) {
  return allAlbums.filter((album) => {
    const isSeedAlbum = album.id === seedAlbum.id;
    const isAlreadyListened = listenedIds.has(album.id);

    return !isSeedAlbum && !isAlreadyListened;
  });
}

function pickFromPool(candidates, predicate, preferredTiers, usedIds) {
  const matching = candidates.filter(
    (album) => !usedIds.has(album.id) && predicate(album)
  );

  for (const tier of preferredTiers) {
    const match = matching.find((album) => album.recognitionTier === tier);
    if (match) {
        usedIds.add(match.id);
        return match;
    }
  }
  return null;
}

export function recommend({ 
  seedAlbum, 
  allAlbums, 
  preference = null, 
  listenedIds = new Set(),
}) {
  if (!seedAlbum || !Array.isArray(allAlbums) || allAlbums.length === 0) {
    return {recommendations: [], confidence: "low"};
  }
  const candidates = getEligibleAlbums(allAlbums, seedAlbum, listenedIds);
  const similarSet = new Set(seedAlbum.similarArtists ?? []);
  const seedVibes = new Set(seedAlbum.vibes ?? []);
  const usedIds = new Set();
  const picks = [];

  const addPick = (album, matchType) => {
    if (!album || picks.length >= 3) return;
    picks.push({ ...album, matchType });
  };

  const isComboMatch = (album) =>
    similarSet.has(album.artist) && album.genre === seedAlbum.genre;

  const sharesVibe = (album) => 
    (album.vibes ?? []).some((vibe) => seedVibes.has(vibe));

  addPick(
    pickFromPool(candidates, isComboMatch, ["high", "medium", "low"], usedIds),
    "combo-genre-similar-artist"
  );

  if (preference === "artist") {
    addPick(
      pickFromPool(
        candidates, 
        (a) => a.artist === seedAlbum.artist,
        ["high", "medium", "low"], 
        usedIds
      ),
      "same-artist"
    );
    addPick(
      pickFromPool(
        candidates, 
        (a) => similarSet.has(a.artist), 
        ["medium", "high", "low"], 
        usedIds
      ),
      "similar-artist-mid"
    );
    addPick(
      pickFromPool(
        candidates, 
        (a) => similarSet.has(a.artist), 
        ["low", "medium", "high"], 
        usedIds
      ),
      "similar-artist-deep"
    );
  } else if (preference === "genre") {
    for (const tier of ["high", "medium", "low"]) {
      addPick(
        pickFromPool(
          candidates, 
          (a) => a.genre === seedAlbum.genre, 
          [tier], 
          usedIds
        ),
        "exact-genre"
      );
    }
  } else if (preference === "vibe") {
    for (const tier of ["high", "medium", "low"]) {
      addPick(
        pickFromPool(
          candidates, 
          sharesVibe, 
          [tier], 
          usedIds
        ), 
        "shared-vibes"
      );
    }
  } else {
    // balance pass when preference is null
    addPick(
      pickFromPool(
        candidates,
        (a) => similarSet.has(a.artist),
        ["medium", "high", "low"],
        usedIds,
      ),
      "similar-artist"
    );
    addPick(
      pickFromPool(
        candidates,
        (a) => a.genre === seedAlbum.genre,
        ["high", "medium", "low"],
        usedIds
      ),
      "exact-genre"
    );
    addPick(
      pickFromPool(
        candidates,
        sharesVibe,
        ["medium", "low", "high"],
        usedIds
      ),
      "shared-vibe"
    );
  }

  // Fallback pass if fewer than 3 picks were found (or no preferences was null / "none")
  const fallbackPredicates = [
    {pred: (a) => a.artist === seedAlbum.artist, label: "fallback-artist" },
    {pred: (a) => (seedAlbum.similarArtists ?? []).includes(a.artist), label: "fallback-similar-artist" },
    {pred: (a) => a.genre === seedAlbum.genre, label: "fallback-genre" },
    {pred: (a) => (a.vibes ?? []).some((v) => (seedAlbum.vibes ?? []).includes(v)), label: "fallback-vibe" },
    {pred: ()  => true, label: "fallback-general" },
  ];

  for (const { pred, label } of fallbackPredicates) {
    while (picks.length < 3) {
      const next = pickFromPool(candidates, pred, ["medium", "low", "high"], usedIds);
      if (!next) break;
      addPick(next, label)
    }
  }

  const directCount = picks.filter(
    (p) => !p.matchType.startsWith("fallback")
  ).length;

  const confidence = 
    picks.length === 3 && directCount === 3
    ? "High"
    : picks.length >= 2 && directCount >= 1
    ? "Medium"
    : "Low";

  return { recommendations: picks, confidence };
}