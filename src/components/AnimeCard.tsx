import type { ParsedRecommendation } from '../utils/types';

interface AnimeCardProps {
  recommendation: ParsedRecommendation;
  onSelect: (anime: ParsedRecommendation) => void;
}

export default function AnimeCard({ recommendation, onSelect }: AnimeCardProps) {
  const {
    title,
    image_url,
    matchScore,
    sourceShows,
    genres = [],
    type,
    mal_score
  } = recommendation;

  // Set color for match scores: high match is glowing cyan/violet
  const getMatchClass = (score: number) => {
    if (score >= 90) return 'match-high';
    if (score >= 75) return 'match-medium';
    return 'match-normal';
  };

  const mainSource = sourceShows[0];

  return (
    <div className="anime-card" onClick={() => onSelect(recommendation)}>
      <div className="card-image-wrapper">
        <img src={image_url} alt={title} loading="lazy" className="card-image" />
        <div className={`match-badge ${getMatchClass(matchScore)}`}>
          {matchScore}% Match
        </div>
        {mal_score && (
          <div className="mal-score-badge">
            ★ {mal_score.toFixed(2)}
          </div>
        )}
      </div>

      <div className="card-details">
        <div className="card-meta">
          {type && <span className="card-type">{type}</span>}
          {genres.slice(0, 2).map((g) => (
            <span key={g} className="genre-pill">
              {g}
            </span>
          ))}
        </div>

        <h4 className="card-title" title={title}>
          {title}
        </h4>

        <div className="card-reason">
          <span className="reason-icon">💡</span>
          <p className="reason-text">
            Based on {mainSource ? `${mainSource.title} (${mainSource.userScore}/10)` : 'your profile preferences'}
          </p>
        </div>

        <div className="card-action">
          <span>View Connection Details</span>
          <span className="arrow-icon">→</span>
        </div>
      </div>
    </div>
  );
}
