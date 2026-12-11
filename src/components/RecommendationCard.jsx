function formatMatchType(matchType) {
  if (!matchType) return "Match";
  if (matchType === "combo-genre-similar-artist") return "Genre + Artist";

  return matchType
    .split("-")
    .map((part) => part.charAt(0).toUpperCase() + part.slice(1))
    .join(" ");
}

export default function RecommendationCard({
  rec,
  isListened,
  onToggleListened,
  seedVibes = [],
}) {
  const isFallback = rec.matchType?.startsWith("fallback");
  const seedVibeSet = new Set(seedVibes);
  const vibes = Array.isArray(rec.vibes) ? rec.vibes : [];

  return (
    <li className={`rec-card ${isListened ? "rec-card--listened" : ""}`}>
      <div className="rec-card__header">
        <div className="rec-card__titles">
          <h3 className="rec-card__title">{rec.title}</h3>
          <p className="rec-card__artist">{rec.artist}</p>
        </div>

        <span
          className={`badge ${isFallback ? "badge--fallback" : "badge--direct"}`}
        >
          {formatMatchType(rec.matchType)}
        </span>
      </div>

      <div className="rec-card__meta">
        <span>Genre: {rec.genre}</span>
        {rec.recognitionTier && <span>Tier: {rec.recognitionTier}</span>}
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

      <div className="rec-card__footer">
        <span className="status-label">
          {isListened ? "Marked as listened" : "Unheard pick"}
        </span>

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