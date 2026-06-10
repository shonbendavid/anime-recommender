import type { MouseEvent } from 'react';
import type { ParsedRecommendation } from '../utils/types';

interface AnimeDetailModalProps {
  anime: ParsedRecommendation;
  onClose: () => void;
}

export default function AnimeDetailModal({ anime, onClose }: AnimeDetailModalProps) {
  const {
    mal_id,
    title,
    image_url,
    matchScore,
    reasons,
    sourceShows,
    genres = [],
    studios = [],
    synopsis = 'No synopsis available.',
    trailer_embed_url,
    mal_score,
    type,
    episodes
  } = anime;

  // Handle clicking on backdrop to close
  const handleBackdropClick = (e: MouseEvent) => {
    if (e.target === e.currentTarget) {
      onClose();
    }
  };

  return (
    <div className="modal-backdrop" onClick={handleBackdropClick}>
      <div className="modal-container">
        <button className="modal-close-btn" onClick={onClose} aria-label="Close modal">
          ×
        </button>

        <div className="modal-content">
          {/* Top Section: Trailer or Large Image */}
          <div className="modal-media-wrapper">
            {trailer_embed_url ? (
              <iframe
                src={`${trailer_embed_url}&autoplay=0`}
                title={`${title} Trailer`}
                className="modal-trailer-iframe"
                allow="accelerometer; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
                allowFullScreen
              ></iframe>
            ) : (
              <div className="modal-no-trailer" style={{ backgroundImage: `url(${image_url})` }}>
                <div className="no-trailer-overlay">
                  <span>No Trailer Available</span>
                </div>
              </div>
            )}
          </div>

          {/* Details Body */}
          <div className="modal-body">
            {/* Header info */}
            <div className="modal-header-info">
              <div className="modal-title-row">
                <h2>{title}</h2>
                <div className="modal-score-pills">
                  <span className="modal-match-badge">{matchScore}% Match</span>
                  {mal_score && <span className="modal-mal-badge">★ {mal_score.toFixed(2)} MAL</span>}
                </div>
              </div>

              <div className="modal-meta-grid">
                {type && (
                  <div className="meta-cell">
                    <span className="meta-label">Format</span>
                    <span className="meta-value">{type}</span>
                  </div>
                )}
                {episodes && (
                  <div className="meta-cell">
                    <span className="meta-label">Episodes</span>
                    <span className="meta-value">{episodes}</span>
                  </div>
                )}
                {studios.length > 0 && (
                  <div className="meta-cell">
                    <span className="meta-label">Studio</span>
                    <span className="meta-value">{studios.join(', ')}</span>
                  </div>
                )}
              </div>

              {genres.length > 0 && (
                <div className="modal-genres-row">
                  {genres.map((g) => (
                    <span key={g} className="modal-genre-pill">
                      {g}
                    </span>
                  ))}
                </div>
              )}
            </div>

            <hr className="modal-divider" />

            {/* Why recommended section */}
            <div className="modal-section why-recommended">
              <h3>Recommendation Context</h3>
              
              <ul className="reasons-list">
                {reasons.map((reason, index) => (
                  <li key={index} className="reason-item">
                    <span className="reason-bullet">✦</span>
                    <span>{reason}</span>
                  </li>
                ))}
              </ul>

              <div className="source-cards-container">
                <span className="source-list-title">Influenced by your ratings for:</span>
                <div className="source-shows-grid">
                  {sourceShows.map((show) => (
                    <div key={show.mal_id} className="source-show-mini-card">
                      <span className="source-title-text">{show.title}</span>
                      <span className="source-score-num">Your Rating: {show.userScore}/10</span>
                    </div>
                  ))}
                </div>
              </div>
            </div>

            <hr className="modal-divider" />

            {/* Synopsis */}
            <div className="modal-section synopsis-section">
              <h3>Synopsis</h3>
              <p className="modal-synopsis-text">{synopsis}</p>
            </div>

            {/* Actions */}
            <div className="modal-actions-footer">
              <a
                href={`https://myanimelist.net/anime/${mal_id}`}
                target="_blank"
                rel="noopener noreferrer"
                className="view-mal-action-btn"
              >
                View on MyAnimeList ↗
              </a>
              <button className="close-action-btn" onClick={onClose}>
                Close
              </button>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
