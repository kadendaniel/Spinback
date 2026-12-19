import AlbumArtwork from "./AlbumArtwork";

export default function RecommendationCard({
  rec,
  isListened,
  onToggleListened,
  seedVibes = [],
}) {
  const seedVibeSet = new Set(seedVibes);
  const vibes = Array.isArray(rec.vibes) ? rec.vibes : [];

  return (
    <li className={`rec-card ${isListened ? "rec-card--listened" : ""}`}>
      <div className="rec-card__top">
        {rec.itunesUrl ? (
          <a
            className="rec-card__artwork-link"
            href={rec.itunesUrl}
            target="_blank"
            rel="noreferrer"
            aria-label={`Open ${rec.title} by ${rec.artist} in Apple Music`}
          >
            <AlbumArtwork album={rec} size="card" />
          </a>
        ) : (
          <AlbumArtwork album={rec} size="card" />
        )}

        <div className="rec-card__information">
          <div className="rec-card__header">
            <div className="rec-card__titles">
              <h3 className="rec-card__title">{rec.title}</h3>
              <p className="rec-card__artist">{rec.artist}</p>
            </div>
          </div>

          <div className="rec-card__meta">
            {rec.year && <span>{rec.year}</span>}
            {rec.genre && <span>{rec.genre}</span>}
            {rec.recognitionTier && <span>Tier: {rec.recognitionTier}</span>}
          </div>
        </div>
      </div>

      {vibes.length > 0 && (
        <div className="rec-card__vibes" aria-label="Album vibes">
          {vibes.map((vibe) => {
            const isMatchedVibe = seedVibeSet.has(vibe);
            return (
              <span 
                key={vibe}
                className={`vibe-chip ${isMatchedVibe ? "vibe-chip--match" : ""}`}
                title={
                  isMatchedVibe
                    ? "Matches seed album vibe"
                    : "Album vibe"
                }
              >
                {vibe}
              </span>
            );
          })}
        </div>
      )}

      {rec.reason && <p className="rec-card__reason">{rec.reason}</p>}

      <div className="rec-card__footer">
        <div className="rec-card__footer-heading">
          <span className="status-label">
            {isListened ? "Marked as listened" : "Unheard pick"}
          </span>
          {rec.itunesUrl && (
            <a
              className="rec-card__apple-link"
              href={rec.itunesUrl}
              target="_blank"
              rel="noreferrer"
            >
              Open in Apple Music
            </a>
          )}
        </div>
        <button
          type="button"
          className={`toggle-btn ${isListened ? "toggle-btn--active" : ""}`}
          onClick={() => onToggleListened(rec.id)}
          aria-pressed={isListened}
        >
          {isListened ? "Listened ✓" : "Mark as listened"}
        </button>
      </div>
    </li>
  );
}