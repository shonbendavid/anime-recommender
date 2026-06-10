export interface MALUserProfile {
  username: string;
  url: string;
  images: {
    jpg: {
      image_url: string;
    };
  };
  statistics: {
    anime: {
      days_watched: number;
      mean_score: number;
      watching: number;
      completed: number;
      on_hold: number;
      dropped: number;
      plan_to_watch: number;
      total_entries: number;
      episodes_watched: number;
    };
  };
}

export interface JikanAnime {
  mal_id: number;
  title: string;
  images: {
    jpg: {
      image_url: string;
      large_image_url?: string;
    };
  };
  type: string;
  episodes: number;
  score: number;
  genres: {
    mal_id: number;
    type: string;
    name: string;
  }[];
  studios: {
    mal_id: number;
    type: string;
    name: string;
  }[];
  synopsis: string;
  trailer?: {
    youtube_id: string;
    url: string;
    embed_url: string;
  };
}

export interface MALAnimeListItem {
  score: number;
  status: string; // e.g. "completed", "watching"
  anime: JikanAnime;
}

export interface RecommendationEntry {
  mal_id: number;
  title: string;
  images: {
    jpg: {
      image_url: string;
      large_image_url?: string;
    };
  };
  url: string;
}

export interface JikanRecommendationItem {
  entry: RecommendationEntry;
  votes: number;
}

// Our parsed recommendation model
export interface ParsedRecommendation {
  mal_id: number;
  title: string;
  image_url: string;
  matchScore: number;
  reasons: string[];
  sourceShows: {
    mal_id: number;
    title: string;
    userScore: number;
  }[];
  genres?: string[];
  studios?: string[];
  synopsis?: string;
  trailer_embed_url?: string;
  mal_score?: number;
  type?: string;
  episodes?: number;
}

export interface UserStats {
  genreCounts: { [genre: string]: number };
  genreScores: { [genre: string]: { totalScore: number; count: number } };
  studioCounts: { [studio: string]: number };
  scoreDistribution: { [score: number]: number };
  totalCompleted: number;
  totalWatching: number;
  averageScore: number;
}
