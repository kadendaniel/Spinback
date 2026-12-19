import RecommendationCard from "./RecommendationCard";

export default function RecommendationList({
  recommendations,
  listenedIds,
  onToggleListened,
  seedVibes = [],
  hasRequested,
  isLoading,
}) {
  const recommendationCount = recommendations.length;

  return (
    <section
      className="results-section"
      aria-label="Recommendations"
      aria-busy={isLoading}
    >
      <div className="results-header">
        <h2>Recommendations</h2>
        {isLoading ? (
          <span className="ai-source">Finding and checking albums…</span>
        ) : recommendationCount > 0 ? (
          <div className="results-header__meta">
            <span className="results-count">
              {recommendationCount} of 3 verified{" "}
              {recommendationCount === 1 ? "pick" : "picks"}
            </span>
            <span className="ai-source">Personalized with Gemini</span>
          </div>
        ) : null}
      </div>

      {isLoading ? (
        <div className="recommendation-loading" role="status" aria-live="polite">
          <p>Checking album matches against the music catalog…</p>
          <ul className="rec-grid rec-grid--loading" aria-hidden="true">
            {[0, 1, 2].map((slot) => (
              <li className="rec-card rec-card--skeleton" key={slot}>
                <div className="rec-card__top">
                  <span className="skeleton-block skeleton-block--art" />
                  <div className="rec-card__information">
                    <span className="skeleton-block skeleton-block--title" />
                    <span className="skeleton-block skeleton-block--text" />
                    <div className="rec-card__meta">
                      <span className="skeleton-block skeleton-block--meta" />
                      <span className="skeleton-block skeleton-block--meta" />
                    </div>
                  </div>
                </div>
                <div className="rec-card__vibes">
                  <span className="skeleton-block skeleton-block--chip" />
                  <span className="skeleton-block skeleton-block--chip" />
                </div>
                <span className="skeleton-block skeleton-block--reason" />
                <div className="rec-card__footer">
                  <div className="rec-card__footer-heading">
                    <span className="skeleton-block skeleton-block--status" />
                    <span className="skeleton-block skeleton-block--link" />
                  </div>
                  <span className="skeleton-block skeleton-block--button" />
                </div>
              </li>
            ))}
          </ul>
        </div>
      ) : recommendationCount === 0 ? (
        <p className="empty-state">
          {hasRequested
            ? "No recommendations to show yet. Try again or adjust your explanation."
            : "Tell Spinback what you liked about the seed album, then ask for recommendations."}
        </p>
      ) : (
        <>
          {recommendationCount < 3 && (
            <p className="results-note" role="status">
              Only {recommendationCount} of 3 suggestions matched an album in the catalog.
              Try again or change your explanation for more options.
            </p>
          )}
          <ul className={`rec-grid rec-grid--${recommendationCount}`}>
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
        </>
      )}
    </section>
  );
}