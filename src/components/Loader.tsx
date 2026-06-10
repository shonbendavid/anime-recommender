
interface LoaderProps {
  progress: {
    current: number;
    total: number;
    statusText: string;
  };
}

export default function Loader({ progress }: LoaderProps) {
  const percentage = Math.min(100, Math.round((progress.current / progress.total) * 100));

  return (
    <div className="loader-overlay">
      <div className="loader-content">
        <div className="loader-spinner-container">
          <div className="pulsing-glow"></div>
          <div className="loader-spinner"></div>
          <span className="loader-percentage">{percentage}%</span>
        </div>

        <h3 className="loader-title">Analyzing MyAnimeList Data</h3>
        
        <div className="progress-bar-container">
          <div 
            className="progress-bar-fill" 
            style={{ width: `${percentage}%` }}
          ></div>
        </div>

        <p className="loader-status">{progress.statusText || 'Processing...'}</p>

        <div className="loader-tips">
          <div className="tip-header">
            <span className="tip-icon">ℹ️</span>
            <span>Why does this take time?</span>
          </div>
          <p className="tip-text">
            To prevent overloading MyAnimeList and respect Jikan API rules, we wait 450ms between requests. 
            For the Top 100 option, this sequential scan takes around 40-50 seconds to complete, but it only happens once! 
            Subsequent visits are cached.
          </p>
        </div>
      </div>
    </div>
  );
}
