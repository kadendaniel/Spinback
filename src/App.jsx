import { useState } from "react";
import albums from "./data/albums.json"
import { recommend } from "./logic/recommend";
import ControlsBar from "./components/ControlsBar";
import RecommendationList from "./components/RecommendationList";
import "./App.css";

export default function App() {
  const [selectedAlbumId, setSelectedAlbumId] = useState(albums[0]?.id ?? "");
  const [preference, setPreference] = useState("none");
  const [listenedIds, setListenedIds] = useState(() => new Set());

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

  return (
    <main className="app-shell">
      <header className="app-header">
        <h1>Spinback</h1>
        <p className="app-subtitle">
          Pick a seed album and matching focus to explore next listens.
        </p>
      </header>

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
    </main>
  )
}