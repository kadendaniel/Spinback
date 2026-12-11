import RecommendationCard from "./RecommendationCard";

export default function RecommendationList({
  recommendations,
  confidence,
  listenedIds,
  onToggleListened,
}) {
  return (
    <section aria-label="Recommendations">
      <p>Confidence: {confidence}</p>

      {recommendations.length === 0 ? (
        <p>No recommendations available with current filters.</p>
      ) : (
        <ul>
          {recommendations.map((rec) => (
            <RecommendationCard
              key={rec.id}
              rec={rec}
              isListened={listenedIds.has(rec.id)}
              onToggleListened={onToggleListened}
            />
          ))}
        </ul>
      )}
    </section>
  );
}