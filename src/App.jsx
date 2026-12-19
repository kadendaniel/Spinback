import { useEffect, useRef, useState } from "react";
import initialAlbums from "./data/albums.json"
import { searchAlbums } from "./api/catalog";
import {fetchLastFmAlbumEnrichment } from "./api/lastfm";
import { normalizeExternalAlbum } from "./logic/normalizeAlbum";
import AlbumArtwork from "./components/AlbumArtwork";
import ControlsBar from "./components/ControlsBar";
import RecommendationList from "./components/RecommendationList";
import "./App.css";

function normalizeAlbumName(value) {
  return value
    .normalize("NFKD")
    .replace(/\p{M}/gu, "")
    .toLowerCase()
    .replace(/&/g, " and ")
    .replace(/[^\p{L}\p{N}]+/gu, " ")
    .trim()
    .replace(/\s+/g, " ");
}

export default function App() {
  const [albums, setAlbums] = useState(initialAlbums);
  const [selectedAlbumId, setSelectedAlbumId] = useState(initialAlbums[0]?.id ?? "");
  const [preference, setPreference] = useState("none");
  const [listenedIds, setListenedIds] = useState(() => new Set());
  const [reason, setReason] = useState("");
  const [recommendations, setRecommendations] = useState([]);
  const [hasRequestedRecommendations, setHasRequestedRecommendations] = useState(false);
  const [isRecommending, setIsRecommending] = useState(false);
  const [recommendError, setRecommendError] = useState("");

  const [searchTerm, setSearchTerm] = useState("");
  const [searchResults, setSearchResults] = useState([]);
  const [isSearching, setIsSearching] = useState(false);
  const [hasSearchedTerm, setHasSearchedTerm] = useState(false);
  const [searchError, setSearchError] = useState("");
  const [seedArtworkError, setSeedArtworkError] = useState("");
  const [isEnriching, setIsEnriching] = useState(false);
  const [enrichError, setEnrichError] = useState("");

  const enrichmentCacheRef = useRef(new Map());
  const seedAlbum = 
    albums.find((album) => album.id === selectedAlbumId) ?? albums[0];
  const seedAlbumId = seedAlbum?.id;
  const seedAlbumTitle = seedAlbum?.title;
  const seedAlbumArtist = seedAlbum?.artist;
  const seedArtworkUrl = seedAlbum?.artworkUrl;

  useEffect(() => {
    const term = searchTerm.trim();
    if (term.length < 2) return undefined;

    const controller = new AbortController();
    const timeoutId = window.setTimeout(async () => {
      setIsSearching(true);
      setSearchError("");
      try {
        const results = await searchAlbums(term, { signal: controller.signal });
        setSearchResults(results);
        setHasSearchedTerm(true);
      } catch (error) {
        if (error?.name !== "AbortError") {
          setSearchError(
            error instanceof Error ? error.message : "Could not search the album catalog."
          );
          setHasSearchedTerm(true);
        }
      } finally {
        if (!controller.signal.aborted) setIsSearching(false);
      }
    }, 300);

    return () => {
      window.clearTimeout(timeoutId);
      controller.abort();
    };
  }, [searchTerm]);

  useEffect(() => {
    if (!seedAlbumId || seedArtworkUrl) return undefined;

    const controller = new AbortController();
    const term = `${seedAlbumArtist} ${seedAlbumTitle}`;
    const currentId = seedAlbumId;

    searchAlbums(term, { signal: controller.signal })
      .then((results) => {
        const expectedTitle = normalizeAlbumName(seedAlbumTitle);
        const expectedArtist = normalizeAlbumName(seedAlbumArtist);
        const exactMatch = results.find(
          (album) =>
            normalizeAlbumName(album.title) === expectedTitle &&
            normalizeAlbumName(album.artist) === expectedArtist
        );
        if (!exactMatch) {
          setSeedArtworkError("No matching cover art was found for this album.");
          return;
        }

        setAlbums((current) =>
          current.map((album) =>
            album.id === currentId
              ? {
                  ...album,
                  artworkUrl: exactMatch.artworkUrl,
                  itunesUrl: exactMatch.itunesUrl,
                  releaseDate: album.releaseDate ?? exactMatch.releaseDate,
                  year: album.year ?? exactMatch.year,
                }
              : album
          )
        );
        setSeedArtworkError("");
      })
      .catch((error) => {
        if (error?.name !== "AbortError") {
          setSeedArtworkError(
            error instanceof Error ? error.message : "Could not load seed album artwork."
          );
        }
      });

    return () => controller.abort();
  }, [seedAlbumId, seedAlbumTitle, seedAlbumArtist, seedArtworkUrl]);

  function handleToggleListened(albumId) {
    setListenedIds((prev) => {
      const next = new Set(prev);
      if (next.has(albumId)) {
        next.delete(albumId);
      } else {
        next.add(albumId);
      }
      return next;
    });
  }

  function handleClearListened() {
    setListenedIds(new Set());
  }

  function handleSeedChange(albumId) {
    setSelectedAlbumId(albumId);
    setReason("");
    setRecommendations([]);
    setHasRequestedRecommendations(false);
    setRecommendError("");
    setEnrichError("");
    setSeedArtworkError("");
  }

  function handlePreferenceChange(nextPreference) {
    setPreference(nextPreference);
    setRecommendations([]);
    setHasRequestedRecommendations(false);
    setRecommendError("");
  }

  async function handleRecommendationSubmit(e) {
    e.preventDefault();
    setIsRecommending(true);
    setRecommendError("");
    setRecommendations([]);
    setHasRequestedRecommendations(true);

    try {
      const response = await fetch("/api/recommendations", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({
          seedAlbum,
          reason,
          preference,
          listenedAlbums: albums
            .filter((album) => listenedIds.has(album.id))
            .map(({ title, artist }) => ({ title, artist })),
        }),
      });
      const payload = await response.json();
      if (!response.ok) {
        throw new Error(payload?.error ?? `Recommendation request failed (${response.status}).`);
      }
      if (!Array.isArray(payload?.recommendations)) {
        throw new Error("The recommendation server returned an invalid response.");
      }
      setRecommendations(payload.recommendations);
      setAlbums((current) => [
        ...payload.recommendations.filter(
          (recommended) => !current.some((album) => album.id === recommended.id)
        ),
        ...current,
      ]);
      setHasRequestedRecommendations(true);
    } catch (err) {
      setRecommendError(
        err instanceof Error ? err.message : "Could not get recommendations from Gemini."
      );
    } finally {
      setIsRecommending(false);
    }
  }

  async function handleSelectSearchResult(searchAlbum) {
    setEnrichError("");
    setSearchTerm("");
    setSearchResults([]);
    setSearchError("");
    setSeedArtworkError("");

    const cached = enrichmentCacheRef.current.get(searchAlbum.id);
    if (cached) {
      setAlbums((current) => [
        cached,
        ...current.filter((album) => album.id !== cached.id),
      ]);
      handleSeedChange(cached.id);
      return;
    }

    const selectedAlbum = normalizeExternalAlbum({
      sourceAlbum: searchAlbum,
      enrichment: {
        id: searchAlbum.id,
        title: searchAlbum.title,
        artist: searchAlbum.artist,
        genre: searchAlbum.genre,
        source: "itunes",
      },
    });
    enrichmentCacheRef.current.set(searchAlbum.id, selectedAlbum);
    setAlbums((current) => [
      selectedAlbum,
      ...current.filter((album) => album.id !== selectedAlbum.id),
    ]);
    handleSeedChange(selectedAlbum.id);

    setIsEnriching(true);
    try {
      const enrichment = await fetchLastFmAlbumEnrichment({
        artist: searchAlbum.artist,
        album: searchAlbum.title,
      });
      const normalized = normalizeExternalAlbum({
        sourceAlbum: searchAlbum,
        enrichment: {
          ...enrichment,
          id: searchAlbum.id,
          title: searchAlbum.title,
          artist: searchAlbum.artist,
          genre: searchAlbum.genre,
        },
      });
      enrichmentCacheRef.current.set(searchAlbum.id, normalized);
      enrichmentCacheRef.current.set(normalized.id, normalized);

      setAlbums((current) =>
        current.map((album) =>
          album.id === normalized.id ? normalized : album
        )
      );
    } catch (err) {
      setEnrichError(`Album selected, but Last.fm could not add tags: ${
        err instanceof Error ? err.message : "request failed"
      }`);
    } finally {
      setIsEnriching(false);
    }
  }

  return (
    <main className="app-shell">
      <header className="app-header">
        <h1>Spinback</h1>
        <p className="app-subtitle">
          Tell us what you love about an album and get personal next-listen ideas.
        </p>
      </header>

      <section className="album-search" aria-labelledby="album-search-title">
        <div className="album-search__heading">
          <div>
            <h2 id="album-search-title">Find an album</h2>
            <p>Search by album or artist, then choose the exact release.</p>
          </div>
          {isSearching && <span aria-live="polite">Searching...</span>}
        </div>
        <label className="sr-only" htmlFor="album-search-input">
          Search albums or artists
        </label>
        <input
          id="album-search-input"
          className="album-search__input"
          type="search"
          autoComplete="off"
          maxLength={120}
          placeholder="Try an album, artist, or both"
          value={searchTerm}
          onChange={(event) => {
            setSearchTerm(event.target.value);
            setSearchResults([]);
            setIsSearching(false);
            setHasSearchedTerm(false);
            setSearchError("");
          }}
          disabled={isEnriching || isRecommending}
        />
        <p className="input-hint">
          Search uses Apple’s album catalog. Review the cover, artist, and release year before selecting.
        </p>

        {searchError && <p className="error-banner" role="alert">{searchError}</p>}
        {searchTerm.trim().length === 1 && (
          <p className="search-status">Type at least 2 characters to search.</p>
        )}
        {hasSearchedTerm && !isSearching && !searchError && searchResults.length === 0 && (
          <p className="search-status">No albums found. Try a different title or artist.</p>
        )}
        {searchResults.length > 0 && (
          <ul className="album-search__results" aria-label="Album search results">
            {searchResults.map((album) => (
              <li key={album.id}>
                <button
                  type="button"
                  className="album-search__result"
                  onClick={() => handleSelectSearchResult(album)}
                  disabled={isEnriching || isRecommending}
                >
                  <AlbumArtwork album={album} size="small" />
                  <span className="album-search__result-text">
                    <strong>{album.title}</strong>
                    <span>{album.artist}</span>
                    <span className="album-search__result-meta">
                      {album.year ?? "Release year unknown"} · {album.genre}
                    </span>
                  </span>
                  <span className="album-search__select">Use this album</span>
                </button>
              </li>
            ))}
          </ul>
        )}
      </section>

      {seedAlbum && (
        <section className="seed-summary" aria-label="Selected seed album">
          <AlbumArtwork album={seedAlbum} size="large" />
          <div className="seed-summary__details">
            <p className="eyebrow">Selected seed album</p>
            <h2>{seedAlbum.title}</h2>
            <p>{seedAlbum.artist}{seedAlbum.year ? ` · ${seedAlbum.year}` : ""}</p>
            {seedArtworkError && <p className="input-hint">{seedArtworkError}</p>}
            {isEnriching && <p className="input-hint">Loading album details…</p>}
            {enrichError && <p className="input-hint">{enrichError}</p>}
          </div>
          {seedAlbum.itunesUrl && (
            <a
              className="seed-summary__link"
              href={seedAlbum.itunesUrl}
              target="_blank"
              rel="noreferrer"
            >
              Open in Apple Music
            </a>
          )}
        </section>
      )}

      {seedAlbum && (
        <>
          <ControlsBar
            preference={preference}
            onSelectPreference={handlePreferenceChange}
            listenedAlbums={albums.filter((album) => listenedIds.has(album.id))}
            onToggleListened={handleToggleListened}
            onClearListened={handleClearListened}
            disabled={isEnriching || isRecommending}
          />

          <form className="recommendation-form" onSubmit={handleRecommendationSubmit}>
            <div className="control-group recommendation-form__reason">
              <label htmlFor="why-liked">What do you like about this album?</label>
              <textarea
                id="why-liked"
                placeholder="e.g. I love the hazy guitars, close vocals, and slow build toward a big emotional finish."
                value={reason}
                onChange={(e) => {
                  setReason(e.target.value);
                  setRecommendations([]);
                  setHasRequestedRecommendations(false);
                  setRecommendError("");
                }}
                minLength={3}
                maxLength={600}
                required
                disabled={isRecommending || isEnriching}
              />
              <span className="input-hint">
                Mention sounds, mood, lyrics, production, or anything else that stood out.
              </span>
            </div>
            <button
              type="submit"
              className="recommend-btn"
              disabled={isRecommending || isEnriching}
            >
              {isRecommending ? "Finding your next listen..." : "Get personal recommendations"}
            </button>
          </form>

          {recommendError && (
            <p className="error-banner" role="alert">
              {recommendError}
            </p>
          )}

          <RecommendationList
            recommendations={recommendations}
            listenedIds={listenedIds}
            onToggleListened={handleToggleListened}
            seedVibes={seedAlbum?.vibes ?? []}
            hasRequested={hasRequestedRecommendations}
            isLoading={isRecommending}
          />
        </>
      )}
      <footer className="app-footer">
        Recommendations are matched to Apple’s catalog; explanations are
        AI-generated.
      </footer>
    </main>
  );
}