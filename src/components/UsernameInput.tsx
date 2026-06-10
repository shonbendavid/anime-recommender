import React, { useState } from 'react';

interface UsernameInputProps {
  onSubmit: (username: string, limit: 10 | 100) => void;
  loading: boolean;
}

export default function UsernameInput({ onSubmit, loading }: UsernameInputProps) {
  const [username, setUsername] = useState('');
  const [limit, setLimit] = useState<10 | 100>(10);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (username.trim()) {
      onSubmit(username.trim(), limit);
    }
  };

  const handleDemoClick = (demoUser: string) => {
    setUsername(demoUser);
    onSubmit(demoUser, limit);
  };

  const demoUsers = ['Xinil', 'Haseo', 'tatsumaki'];

  return (
    <div className="login-container">
      <div className="brand-logo">
        <div className="logo-icon"></div>
        <h1>MAL Nexus</h1>
        <p className="subtitle">Personalized Anime Discovery & Analytics</p>
      </div>

      <div className="login-card">
        <form onSubmit={handleSubmit} className="login-form">
          <div className="input-group">
            <label htmlFor="username">MyAnimeList Username</label>
            <input
              type="text"
              id="username"
              placeholder="e.g., Xinil"
              value={username}
              onChange={(e) => setUsername(e.target.value)}
              disabled={loading}
              required
              autoComplete="off"
            />
          </div>

          <div className="limit-group">
            <label>Analysis Depth</label>
            <div className="segmented-control">
              <button
                type="button"
                className={`segment-btn ${limit === 10 ? 'active' : ''}`}
                onClick={() => setLimit(10)}
                disabled={loading}
              >
                Top 10 Anime
                <span className="btn-desc">Fast (~5s)</span>
              </button>
              <button
                type="button"
                className={`segment-btn ${limit === 100 ? 'active' : ''}`}
                onClick={() => setLimit(100)}
                disabled={loading}
              >
                Top 100 Anime
                <span className="btn-desc">Deep (~45s)</span>
              </button>
            </div>
          </div>

          <button type="submit" className="submit-btn" disabled={loading || !username.trim()}>
            {loading ? 'Initializing...' : 'Generate Recommendations'}
          </button>
        </form>

        <div className="demo-users-list">
          <span>Or test with a demo user:</span>
          <div className="demo-buttons">
            {demoUsers.map((user) => (
              <button
                key={user}
                type="button"
                onClick={() => handleDemoClick(user)}
                disabled={loading}
                className="demo-btn"
              >
                {user}
              </button>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}
