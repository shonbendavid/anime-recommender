import { useState, useMemo } from 'react';
import { useMALData } from './hooks/useMALData';
import UsernameInput from './components/UsernameInput';
import Loader from './components/Loader';
import Header from './components/Header';
import Dashboard from './components/Dashboard';
import AnimeCard from './components/AnimeCard';
import AnimeDetailModal from './components/AnimeDetailModal';
import type { ParsedRecommendation } from './utils/types';

export default function App() {
  const {
    loading,
    error,
    progress,
    userProfile,
    animeList,
    recommendations,
    fetchMALData,
    resetData
  } = useMALData();

  const [selectedAnime, setSelectedAnime] = useState<ParsedRecommendation | null>(null);
  
  const [searchTerm, setSearchTerm] = useState('');
  const [selectedGenre, setSelectedGenre] = useState('');
  const [selectedType, setSelectedType] = useState('');
  const [sortBy, setSortBy] = useState<'match' | 'mal_score'>('match');

  const availableGenres = useMemo(() => {
    const genresSet = new Set<string>();
    recommendations.forEach((rec) => {
      rec.genres?.forEach((genre) => genresSet.add(genre));
    });
    return Array.from(genresSet).sort();
  }, [recommendations]);

  const availableTypes = useMemo(() => {
    const typesSet = new Set<string>();
    recommendations.forEach((rec) => {
      if (rec.type) typesSet.add(rec.type);
    });
    return Array.from(typesSet).sort();
  }, [recommendations]);

  const filteredRecommendations = useMemo(() => {
    let result = [...recommendations];

    if (searchTerm.trim()) {
      const query = searchTerm.toLowerCase().trim();
      result = result.filter((rec) => rec.title.toLowerCase().includes(query));
    }

    if (selectedGenre) result = result.filter((rec) => rec.genres?.includes(selectedGenre));
    if (selectedType) result = result.filter((rec) => rec.type === selectedType);

    if (sortBy === 'match') {
      result.sort((a, b) => b.matchScore - a.matchScore);
    } else {
      result.sort((a, b) => (b.mal_score || 0) - (a.mal_score || 0));
    }

    return result;
  }, [recommendations, searchTerm, selectedGenre, selectedType, sortBy]);

  const handleReset = () => {
    setSearchTerm('');
    setSelectedGenre('');
    setSelectedType('');
    setSortBy('match');
    setSelectedAnime(null);
    resetData();
  };

  return (
    <div className="app-container">
      <div className="ambient-glow-1"></div>
      <div className="ambient-glow-2"></div>

      {/* loading */}
      {loading && <Loader progress={progress} />}

      {error && (
        <div className="error-banner">
          <div className="error-content">
            <span className="error-icon">⚠️</span>
            <p>{error}</p>
          </div>
          <button className="error-close-btn" onClick={handleReset}>
            ×
          </button>
        </div>
      )}

      {!userProfile && !loading && (
        <UsernameInput onSubmit={fetchMALData} loading={loading} />
      )}

      {userProfile && !loading && (
        <>
          <Header profile={userProfile} onReset={handleReset} />
          <Dashboard profile={userProfile} animeList={animeList} />

          <section className="recommendations-section">
            <div className="section-header">
              <h2>Tailored Recommendations</h2>
            </div>

            {/* filters */}
            <div className="filters-bar">
              <div className="filter-input-wrap">
                <span className="search-icon">🔍</span>
                <input
                  type="text"
                  placeholder="Search recommendations..."
                  value={searchTerm}
                  onChange={(e) => setSearchTerm(e.target.value)}
                  className="search-input"
                />
              </div>

              <div className="filter-selects">
                <select
                  value={selectedGenre}
                  onChange={(e) => setSelectedGenre(e.target.value)}
                  className="select-control"
                >
                  <option value="">All Genres</option>
                  {availableGenres.map((genre) => (
                    <option key={genre} value={genre}>
                      {genre}
                    </option>
                  ))}
                </select>

                <select
                  value={selectedType}
                  onChange={(e) => setSelectedType(e.target.value)}
                  className="select-control"
                >
                  <option value="">All Formats</option>
                  {availableTypes.map((type) => (
                    <option key={type} value={type}>
                      {type}
                    </option>
                  ))}
                </select>

                <select
                  value={sortBy}
                  onChange={(e) => setSortBy(e.target.value as 'match' | 'mal_score')}
                  className="select-control"
                >
                  <option value="match">Sort by: Match Score</option>
                  <option value="mal_score">Sort by: MAL Rating</option>
                </select>
              </div>
            </div>

            {filteredRecommendations.length > 0 ? (
              <div className="anime-grid">
                {filteredRecommendations.map((rec) => (
                  <AnimeCard
                    key={rec.mal_id}
                    recommendation={rec}
                    onSelect={setSelectedAnime}
                  />
                ))}
              </div>
            ) : (
              <div className="chart-panel" style={{ textAlign: 'center', padding: '4rem 2rem' }}>
                <span style={{ fontSize: '3rem', display: 'block', marginBottom: '1rem' }}>🔍</span>
                <h4 style={{ color: '#fff', fontSize: '1.25rem', marginBottom: '0.5rem' }}>No anime match your filters</h4>
                <p style={{ color: 'var(--text-secondary)' }}>Try broadening your search term or selecting "All Genres".</p>
              </div>
            )}
          </section>

          {selectedAnime && (
            <AnimeDetailModal
              anime={selectedAnime}
              onClose={() => setSelectedAnime(null)}
            />
          )}
        </>
      )}
    </div>
  );
}
