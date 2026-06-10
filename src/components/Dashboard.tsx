import type { MALUserProfile, MALAnimeListItem } from '../utils/types';
import { calculateUserStats } from '../utils/recommendationEngine';

interface DashboardProps {
  profile: MALUserProfile;
  animeList: MALAnimeListItem[];
}

export default function Dashboard({ profile, animeList }: DashboardProps) {
  const stats = calculateUserStats(animeList);

  // Get Top 5 genres
  const topGenres = Object.entries(stats.genreCounts)
    .sort((a, b) => b[1] - a[1])
    .slice(0, 5)
    .map(([genre, count]) => {
      const scoreObj = stats.genreScores[genre];
      const avgScore = scoreObj ? (scoreObj.totalScore / scoreObj.count).toFixed(1) : 'N/A';
      return { genre, count, avgScore };
    });

  // Get Top 3 studios
  const topStudios = Object.entries(stats.studioCounts)
    .sort((a, b) => b[1] - a[1])
    .slice(0, 3)
    .map(([studio, count]) => ({ studio, count }));

  // Find max count in score distribution for SVG scaling
  const maxScoreCount = Math.max(...Object.values(stats.scoreDistribution), 1);

  // SVG Score Distribution Setup
  const scoreKeys = [1, 2, 3, 4, 5, 6, 7, 8, 9, 10];

  return (
    <div className="dashboard-grid">
      {/* Overview Stat Cards */}
      <div className="stats-cards-row">
        <div className="stat-card">
          <span className="card-icon">⏱️</span>
          <div className="card-data">
            <span className="card-num">{Math.round(profile.statistics.anime.days_watched)}</span>
            <span className="card-label">Days Watched</span>
          </div>
        </div>

        <div className="stat-card">
          <span className="card-icon">🍿</span>
          <div className="card-data">
            <span className="card-num">{profile.statistics.anime.episodes_watched.toLocaleString()}</span>
            <span className="card-label">Episodes Seen</span>
          </div>
        </div>

        <div className="stat-card">
          <span className="card-icon">🎨</span>
          <div className="card-data">
            <span className="card-num" title={topStudios[0]?.studio || 'None'}>
              {topStudios[0]?.studio ? (topStudios[0].studio.length > 12 ? `${topStudios[0].studio.substring(0, 10)}...` : topStudios[0].studio) : 'N/A'}
            </span>
            <span className="card-label">Top Studio ({topStudios[0]?.count || 0} shows)</span>
          </div>
        </div>

        <div className="stat-card">
          <span className="card-icon">⭐</span>
          <div className="card-data">
            <span className="card-num">{stats.averageScore.toFixed(2)}</span>
            <span className="card-label">Your Avg Score</span>
          </div>
        </div>
      </div>

      <div className="charts-container">
        {/* Genre Preference Panel */}
        <div className="chart-panel">
          <h3>Top Genres & Ratings</h3>
          <div className="genre-bars-list">
            {topGenres.map(({ genre, count, avgScore }, index) => {
              const maxCount = topGenres[0]?.count || 1;
              const barWidth = `${(count / maxCount) * 100}%`;
              return (
                <div key={genre} className="genre-bar-item">
                  <div className="genre-bar-header">
                    <span className="genre-rank">#{index + 1}</span>
                    <span className="genre-name">{genre}</span>
                    <span className="genre-stats">
                      {count} shows <span className="genre-score-tag">★ {avgScore}</span>
                    </span>
                  </div>
                  <div className="genre-bar-track">
                    <div className="genre-bar-fill" style={{ width: barWidth }}></div>
                  </div>
                </div>
              );
            })}
          </div>
        </div>

        {/* Score Distribution Chart */}
        <div className="chart-panel">
          <h3>Rating Distribution</h3>
          <div className="score-chart-wrapper">
            <svg viewBox="0 0 400 200" className="score-svg">
              <defs>
                <linearGradient id="barGrad" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="0%" stopColor="#a855f7" />
                  <stop offset="100%" stopColor="#06b6d4" />
                </linearGradient>
              </defs>
              
              {/* Draw grids */}
              <line x1="30" y1="20" x2="380" y2="20" stroke="#1f2937" strokeWidth="1" strokeDasharray="3" />
              <line x1="30" y1="85" x2="380" y2="85" stroke="#1f2937" strokeWidth="1" strokeDasharray="3" />
              <line x1="30" y1="150" x2="380" y2="150" stroke="#1f2937" strokeWidth="1" strokeDasharray="3" />
              
              {scoreKeys.map((score, index) => {
                const count = stats.scoreDistribution[score] || 0;
                const barHeight = count > 0 ? (count / maxScoreCount) * 140 : 0;
                const x = 35 + index * 34;
                const y = 160 - barHeight;
                
                return (
                  <g key={score} className="chart-bar-group">
                    <title>{`${count} shows rated ${score}/10`}</title>
                    {/* Hover hotspot */}
                    <rect x={x - 2} y="10" width="30" height="150" fill="transparent" />
                    {/* Visual bar */}
                    <rect
                      x={x}
                      y={y}
                      width="26"
                      height={barHeight}
                      rx="3"
                      fill="url(#barGrad)"
                      className="svg-bar"
                    />
                    {/* Text count on top of bar */}
                    {count > 0 && (
                      <text
                        x={x + 13}
                        y={y - 6}
                        textAnchor="middle"
                        fill="#9ca3af"
                        fontSize="9"
                        fontWeight="bold"
                      >
                        {count}
                      </text>
                    )}
                    {/* X axis labels */}
                    <text
                      x={x + 13}
                      y="180"
                      textAnchor="middle"
                      fill="#6b7280"
                      fontSize="10"
                      fontWeight="bold"
                    >
                      {score}
                    </text>
                  </g>
                );
              })}
              {/* Base line */}
              <line x1="30" y1="160" x2="385" y2="160" stroke="#374151" strokeWidth="2" />
            </svg>
          </div>
        </div>
      </div>
    </div>
  );
}
