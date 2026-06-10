import type { MALUserProfile } from '../utils/types';

interface HeaderProps {
  profile: MALUserProfile;
  onReset: () => void;
}

export default function Header({ profile, onReset }: HeaderProps) {
  const avatar = profile.images.jpg.image_url || 'https://myanimelist.net/images/neko.gif';

  return (
    <header className="app-header">
      <div className="header-brand">
        <div className="logo-dot"></div>
        <h2>MAL Nexus</h2>
      </div>

      <div className="profile-widget">
        <div className="profile-info">
          <img src={avatar} alt={profile.username} className="user-avatar" />
          <div className="user-text">
            <span className="welcome-text">Connected Account</span>
            <a 
              href={profile.url} 
              target="_blank" 
              rel="noopener noreferrer" 
              className="user-name-link"
              title="Open MyAnimeList Profile"
            >
              {profile.username} <span className="external-icon">↗</span>
            </a>
          </div>
        </div>

        <div className="quick-stats">
          <div className="q-stat-item">
            <span className="q-val">{profile.statistics.anime.completed}</span>
            <span className="q-lbl">Completed</span>
          </div>
          <div className="q-stat-item">
            <span className="q-val">{profile.statistics.anime.watching}</span>
            <span className="q-lbl">Watching</span>
          </div>
          <div className="q-stat-item">
            <span className="q-val">{profile.statistics.anime.mean_score.toFixed(2)}</span>
            <span className="q-lbl">Mean Score</span>
          </div>
        </div>

        <button onClick={onReset} className="reset-btn" title="Scan a different username">
          Disconnect
        </button>
      </div>
    </header>
  );
}
