import RecommendationCard from "./RecommendationCard";

export default function RecommendationList({
  recommendations,
  confidence,
  listenedIds,
  onToggleListened,
  seedVibes = [],
}) {
  const confidenceLevel = (confidence || "low").toLowerCase();

  return (
    <section className="results-section" aria-label="Recommendations">
      <div className="result-header">
        <h2>Recommendations</h2>
        <span
          className={`confidence-badge confidence-badge--${confidenceLevel}`}
        >
          Confidence: {confidence}
        </span>
      </div>

      {recommendations.length === 0 ? (
        <p className="empty-state">
          No recommendations available with current filters
        </p>
      ) : (
        <ul className="rec-grid">
          {recommendations.map((rec) => (
            <RecommendationCard
              key={rec.id}
              rec={rec}
              isListened={listenedIds.has(rec.id)}
              onToggleListened={onToggleListened}
              seedVibes={seedVibes}
            />
          ))}
        </ul>
      )}
    </section>
  );
}