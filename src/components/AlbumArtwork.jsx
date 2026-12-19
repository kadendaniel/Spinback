import { useState } from "react";

export default function AlbumArtwork({ album, size = "medium" }) {
  const [failedArtworkUrl, setFailedArtworkUrl] = useState("");

  if (!album?.artworkUrl || failedArtworkUrl === album.artworkUrl) {
    return (
      <div className={`album-art album-art--${size} album-art--placeholder`}>
        <span>Artwork unavailable</span>
      </div>
    );
  }

  return (
    <img
      className={`album-art album-art--${size}`}
      src={album.artworkUrl}
      alt={`Album cover for ${album.title}`}
      loading="lazy"
      onError={() => setFailedArtworkUrl(album.artworkUrl)}
    />
  );
}
