export default function ControlsBar({
  albums,
  selectedAlbumId,
  onSelectAlbum,
  preference,
  onSelectPreference,
  listenedCount,
}) {
  return (
    <section className="controls-bar" aria-label="Recommendation controls">
      <div className="control-group">
        <label htmlFor="seed-album">Seed Album</label>
        <select
          id="seed-album"
          value={selectedAlbumId}
          onChange={(e) => onSelectAlbum(e.target.value)}
        >
          {albums.map((album) => (
            <option key={album.id} value={album.id}>
              {album.title} — {album.artist}
            </option>
          ))}
        </select>
      </div>

      <div className="control-group">
        <label htmlFor="preference">Preference</label>
        <select
          id="preference"
          value={preference}
          onChange={(e) => onSelectPreference(e.target.value)}
        >
          <option value="none">None (Balanced)</option>
          <option value="artist">Artist</option>
          <option value="genre">Genre</option>
          <option value="vibe">Vibe</option>
        </select>
      </div>

      <div className="listened-summary" aria-live="polite">
        <span>Listened:</span>
        <strong>{listenedCount}</strong>
      </div>
    </section>
  );
}