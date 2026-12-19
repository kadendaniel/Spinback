export default function ControlsBar({
  preference,
  onSelectPreference,
  listenedAlbums,
  onToggleListened,
  onClearListened,
  disabled = false,
}) {
  return (
    <section className="controls-bar" aria-label="Recommendation controls">
      <div className="control-group">
        <label htmlFor="preference">Optional recommendation focus</label>
        <select
          id="preference"
          value={preference}
          onChange={(e) => onSelectPreference(e.target.value)}
          disabled={disabled}
        >
          <option value="none">None (let my explanation lead)</option>
          <option value="artist">Artist</option>
          <option value="genre">Genre</option>
          <option value="vibe">Vibe</option>
        </select>
        <span className="input-hint">
          A secondary cue; your explanation stays primary.
        </span>
      </div>

      <details className="listened-manager">
        <summary
          className="listened-summary"
          aria-label={`${listenedAlbums.length} albums marked as listened. Expand to manage them.`}
        >
          <span>Listened</span>
          <strong aria-live="polite">{listenedAlbums.length}</strong>
          <span className="listened-summary__hint">Manage list</span>
        </summary>
        <div className="listened-panel">
          <p className="listened-panel__intro">
            These albums are excluded from future recommendations in this session.
          </p>
          {listenedAlbums.length === 0 ? (
            <p className="listened-panel__empty">
              Mark a recommendation as listened to add it here.
            </p>
          ) : (
            <>
              <ul className="listened-list">
                {listenedAlbums.map((album) => (
                  <li key={album.id}>
                    <span className="listened-album__details">
                      <strong>{album.title}</strong>
                      <span>{album.artist}</span>
                    </span>
                    <button
                      type="button"
                      className="listened-action"
                      onClick={() => onToggleListened(album.id)}
                      disabled={disabled}
                    >
                      Undo
                    </button>
                  </li>
                ))}
              </ul>
              <button
                type="button"
                className="listened-action listened-action--clear"
                onClick={onClearListened}
                disabled={disabled}
              >
                Clear listened list
              </button>
            </>
          )}
        </div>
      </details>
    </section>
  );
}