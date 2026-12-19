const ITUNES_SEARCH_URL = "https://itunes.apple.com/search";

export class MusicCatalogError extends Error {
  constructor(statusCode, message) {
    super(message);
    this.name = "MusicCatalogError";
    this.statusCode = statusCode;
  }
}

export function normalizeMatchText(value) {
  return value
    .normalize("NFKD")
    .replace(/\p{M}/gu, "")
    .toLowerCase()
    .replace(/&/g, " and ")
    .replace(/[^\p{L}\p{N}]+/gu, " ")
    .trim()
    .replace(/\s+/g, " ");
}

export function mapItunesAlbum(result) {
  if (
    !result ||
    result.wrapperType !== "collection" ||
    result.collectionType !== "Album" ||
    !Number.isInteger(result.collectionId) ||
    typeof result.collectionName !== "string" ||
    typeof result.artistName !== "string"
  ) {
    return null;
  }

  const releaseDate =
    typeof result.releaseDate === "string" ? result.releaseDate : null;
  const artworkUrl =
    typeof result.artworkUrl100 === "string"
      ? result.artworkUrl100.replace(/100x100bb/g, "600x600bb")
      : null;

  return {
    id: `itunes:${result.collectionId}`,
    collectionId: result.collectionId,
    title: result.collectionName,
    artist: result.artistName,
    genre: typeof result.primaryGenreName === "string" ? result.primaryGenreName : "Unknown",
    year: releaseDate?.slice(0, 4) ?? null,
    releaseDate,
    trackCount: Number.isInteger(result.trackCount) ? result.trackCount : null,
    artworkUrl,
    itunesUrl: typeof result.collectionViewUrl === "string" ? result.collectionViewUrl : null,
  };
}

export function findExactAlbumMatch(albums, { title, artist }) {
  const expectedTitle = normalizeMatchText(title);
  const expectedArtist = normalizeMatchText(artist);

  return albums.find(
    (album) =>
      normalizeMatchText(album.title) === expectedTitle &&
      normalizeMatchText(album.artist) === expectedArtist
  );
}

export function rankItunesAlbums(term, albums) {
  const queryTokens = [
    ...new Set(normalizeMatchText(term).split(" ").filter((token) => token.length > 1)),
  ];
  if (queryTokens.length === 0) return albums;

  const minimumMatches =
    queryTokens.length <= 2 ? queryTokens.length : Math.ceil(queryTokens.length * 0.67);

  return albums
    .map((album, index) => {
      const albumTokens = normalizeMatchText(`${album.title} ${album.artist}`).split(" ");
      const matches = queryTokens.filter((queryToken) =>
        albumTokens.some(
          (albumToken) =>
            albumToken === queryToken ||
            albumToken.startsWith(queryToken) ||
            queryToken.startsWith(albumToken)
        )
      ).length;
      return { album, index, matches };
    })
    .filter(({ matches }) => matches >= minimumMatches)
    .sort((left, right) => right.matches - left.matches || left.index - right.index)
    .map(({ album }) => album);
}

export async function searchItunesAlbums(term, { fetchImpl = fetch } = {}) {
  const url = new URL(ITUNES_SEARCH_URL);
  url.search = new URLSearchParams({
    term,
    entity: "album",
    media: "music",
    country: "US",
    limit: "12",
  }).toString();

  let response;
  try {
    response = await fetchImpl(url, {
      signal: AbortSignal.timeout(10_000),
    });
  } catch (error) {
    if (error?.name === "TimeoutError") {
      throw new MusicCatalogError(504, "The music catalog search timed out. Please try again.");
    }
    throw new MusicCatalogError(502, "Could not reach the music catalog. Please try again.");
  }

  if (!response.ok) {
    throw new MusicCatalogError(
      502,
      `The music catalog search failed (${response.status}).`
    );
  }

  let payload;
  try {
    payload = await response.json();
  } catch {
    throw new MusicCatalogError(502, "The music catalog returned unreadable search results.");
  }

  if (!Array.isArray(payload?.results)) {
    throw new MusicCatalogError(502, "The music catalog returned an invalid search response.");
  }

  return rankItunesAlbums(
    term,
    payload.results.map(mapItunesAlbum).filter(Boolean)
  );
}
