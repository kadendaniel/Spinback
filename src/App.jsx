import { useRef, useState } from "react";
import initialAlbums from "./data/albums.json"
import { recommend } from "./logic/recommend";
import {fetchLastFmAlbumEnrichment } from "./api/lastfm";
import { normalizeExternalAlbum } from "./logic/normalizeAlbum";
import ControlsBar from "./components/ControlsBar";
import RecommendationList from "./components/RecommendationList";
import "./App.css";

export default function App() {
  const [albums, setAlbums] = useState(initialAlbums);
  const [selectedAlbumId, setSelectedAlbumId] = useState(initialAlbums[0]?.id ?? "");
  const [preference, setPreference] = useState("none");
  const [listenedIds, setListenedIds] = useState(() => new Set());

  // quick lookup/enrichment state
  const [lookupArtist, setLookupArtist] = useState("");
  const [lookupAlbum, setLookupAlbum] = useState("");
  const [isEnriching, setIsEnriching] = useState(false);
  const [enrichError, setEnrichError] = useState("");

  const enrichmentCacheRef = useRef(new Map());

  const seedAlbum = 
    albums.find((album) => album.id === selectedAlbumId) ?? albums[0];
  
  const normalizedPreference = preference === "none" ? null : preference

  const { recommendations, confidence } = recommend({
    seedAlbum,
    allAlbums: albums,
    preference: normalizedPreference,
    listenedIds,
  });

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

  async function handleEnrichAlbum({ artist, album, spotifyAlbum = null }) {
    const cleanArtist = (artist ?? spotifyAlbum?.artists?.[0]?.name ?? "").trim();
    const cleanTitle = (album ?? spotifyAlbum?.name ?? "").trim();
  
    if (!cleanArtist || !cleanTitle) {
      setEnrichError("Enter both an artist and an album title to look up.");
      return;
    }

    const cacheKey = spotifyAlbum?.id
      ? `spotify:${spotifyAlbum.id}`
      : `lastfm:${cleanArtist.toLowerCase()}::${cleanTitle.toLowerCase()}`

    setEnrichError("");

    const cached = enrichmentCacheRef.current.get(cacheKey);
    if (cached) {
      setAlbums((prev) => 
        prev.some((a) => a.id === cached.id) ? prev : [cached, ...prev]
      );
      setSelectedAlbumId(cached.id);
      return;
    }

    setIsEnriching(true);
    try {
      const enrichment = await fetchLastFmAlbumEnrichment({
        artist: cleanArtist,
        album: cleanTitle,
      });
      console.log("Raw last.fm enrichment:", enrichment);
      
      const normalized = normalizeExternalAlbum({
        spotifyAlbum,
        enrichment: {
          ...enrichment,
          id: spotifyAlbum?.id ? `spotify:${spotifyAlbum.id}` : cacheKey,
          title: cleanTitle,
          artist: cleanArtist,
        },
      });
      console.log("Normalized album:", normalized)

      enrichmentCacheRef.current.set(cacheKey, normalized);
      enrichmentCacheRef.current.set(normalized.id, normalized);

      setAlbums((prev) => {
        const exists = prev.some((a) => a.id === normalized.id);
        return exists
          ? prev.map((a) => (a.id === normalized.id ? normalized : a))
          : [normalized, ...prev];
      });

      setSelectedAlbumId(normalized.id);
      setLookupArtist("");
      setLookupAlbum("");
    } catch (err) {
      setEnrichError(
        err instanceof Error ? err.message : "Could not enrich album from Last.fm."
      );
    } finally {
      setIsEnriching(false);
    }
  }

  function handleLookupSubmit(e) {
    e.preventDefault();
    handleEnrichAlbum({ artist: lookupArtist, album: lookupAlbum });
  }

  return (
    <main className="app-shell">
      <header className="app-header">
        <h1>Spinback</h1>
        <p className="app-subtitle">
          Pick a seed album and matching focus to explore next listens.
        </p>
      </header>

      <form className="lookup-bar" onSubmit={handleLookupSubmit}>
        <div className="control-group">
          <label htmlFor="lookup-artist">Artist</label>
          <input
            id="lookup-artist"
            type="text"
            placeholder="e.g. Daft Punk"
            value={lookupArtist}
            onChange={(e) => setLookupArtist(e.target.value)}
            disabled={isEnriching}
          />
        </div>

        <div className="control-group">
          <label htmlFor="lookup-album">Album</label>
          <input
            id="lookup-album"
            type="text"
            placeholder="e.g. Discovery"
            value={lookupAlbum}
            onChange={(e) => setLookupAlbum(e.target.value)}
            disabled={isEnriching}
          />
        </div>

        <button
          type="submit"
          className="toggle-btn"
          disabled={isEnriching}
        >
          {isEnriching ? "Enriching..." : "Fetch & Seed"}
        </button>
      </form>

      {enrichError && (
        <p className="error-banner" role="alert">
          {enrichError}
        </p>
      )}

      {seedAlbum && (
        <>
          <ControlsBar
            albums={albums}
            selectedAlbumId={seedAlbum.id}
            onSelectAlbum={setSelectedAlbumId}
            preference={preference}
            onSelectPreference={setPreference}
            listenedCount={listenedIds.size}
          />

          <RecommendationList
            recommendations={recommendations}
            confidence={confidence}
            listenedIds={listenedIds}
            onToggleListened={handleToggleListened}
            seedVibes={seedAlbum?.vibes ?? []}
          />
        </>
      )}
    </main>
  );
}