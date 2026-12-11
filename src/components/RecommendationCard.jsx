export default function RecommendationCard({
  rec,
  isListened,
  onToggleListened,
}) {
  return (
    <li>
      <div>
        <strong>{rec.title}</strong> by {rec.artist}
      </div>
      <div>
        <span>Genre: {rec.genre}</span> · <span>Match: {rec.matchType}</span>
      </div>
      <button type="button" onClick={() => onToggleListened(rec.id)}>
        {isListened ? "Listened" : "Mark as listened"}
      </button>
    </li>
  );
}