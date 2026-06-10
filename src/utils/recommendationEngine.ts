import type { MALAnimeListItem, JikanRecommendationItem, ParsedRecommendation, UserStats } from './types';

// Calculate user watch statistics, genre preferences, and studio preferences
export function calculateUserStats(animeList: MALAnimeListItem[]): UserStats {
  const genreCounts: { [genre: string]: number } = {};
  const genreScores: { [genre: string]: { totalScore: number; count: number } } = {};
  const studioCounts: { [studio: string]: number } = {};
  const scoreDistribution: { [score: number]: number } = {
    10: 0, 9: 0, 8: 0, 7: 0, 6: 0, 5: 0, 4: 0, 3: 0, 2: 0, 1: 0
  };

  let totalScore = 0;
  let ratedCount = 0;
  let totalCompleted = 0;
  let totalWatching = 0;

  animeList.forEach((item) => {
    // Basic status count
    if (item.status === 'completed') totalCompleted++;
    if (item.status === 'watching') totalWatching++;

    // Score distribution
    if (item.score > 0) {
      totalScore += item.score;
      ratedCount++;
      const roundedScore = Math.round(item.score);
      if (scoreDistribution[roundedScore] !== undefined) {
        scoreDistribution[roundedScore]++;
      }
    }

    // Genre count & scores
    if (item.anime.genres) {
      item.anime.genres.forEach((genre) => {
        const name = genre.name;
        genreCounts[name] = (genreCounts[name] || 0) + 1;

        if (item.score > 0) {
          if (!genreScores[name]) {
            genreScores[name] = { totalScore: 0, count: 0 };
          }
          genreScores[name].totalScore += item.score;
          genreScores[name].count += 1;
        }
      });
    }

    // Studio count
    if (item.anime.studios) {
      item.anime.studios.forEach((studio) => {
        const name = studio.name;
        studioCounts[name] = (studioCounts[name] || 0) + 1;
      });
    }
  });

  const averageScore = ratedCount > 0 ? Number((totalScore / ratedCount).toFixed(2)) : 0;

  return {
    genreCounts,
    genreScores,
    studioCounts,
    scoreDistribution,
    totalCompleted,
    totalWatching,
    averageScore
  };
}

interface TempCandidate {
  mal_id: number;
  title: string;
  image_url: string;
  votes: number;
  sourceShows: {
    mal_id: number;
    title: string;
    userScore: number;
  }[];
}

// Aggregates raw Jikan recommendations and ranks the candidates
export function generateRecommendationCandidates(
  animeList: MALAnimeListItem[],
  recommendationsBySource: { [sourceId: number]: JikanRecommendationItem[] }
): ParsedRecommendation[] {
  // 1. Map of watched MAL IDs to filter them out
  const watchedIds = new Set<number>(animeList.map(item => item.anime.mal_id));

  // 2. Dictionary of candidates
  const candidates: { [mal_id: number]: TempCandidate } = {};

  // For each source anime's recommendations
  Object.keys(recommendationsBySource).forEach((srcIdStr) => {
    const sourceId = Number(srcIdStr);
    const sourceItem = animeList.find(item => item.anime.mal_id === sourceId);
    if (!sourceItem) return;

    const sourceTitle = sourceItem.anime.title;
    const userScore = sourceItem.score || 7; // Default to 7 if unrated

    const recs = recommendationsBySource[sourceId] || [];

    recs.forEach((rec) => {
      const recId = rec.entry.mal_id;

      // Filter out if already watched
      if (watchedIds.has(recId)) return;

      if (!candidates[recId]) {
        candidates[recId] = {
          mal_id: recId,
          title: rec.entry.title,
          image_url: rec.entry.images.jpg.image_url,
          votes: 0,
          sourceShows: []
        };
      }

      candidates[recId].votes += rec.votes;
      candidates[recId].sourceShows.push({
        mal_id: sourceId,
        title: sourceTitle,
        userScore: userScore
      });
    });
  });

  // Convert candidates object to array and score them
  const rankedList: ParsedRecommendation[] = Object.values(candidates).map((c) => {
    // Scoring Algorithm:
    // Base Score: Sum of (sourceUserScore * 10) for each recommending source
    // Frequency Bonus: Extra weight if multiple favorite anime recommend this title
    // Community Votes Factor: Logarithmic scaling of MAL user agreement votes
    
    let baseScore = 0;
    c.sourceShows.forEach((src) => {
      // Scale rating: a 10 rating gets 100 points, 9 gets 90 points, etc.
      baseScore += src.userScore * 10;
    });

    // Average user rating of source shows
    const avgSourceScore = c.sourceShows.reduce((sum, s) => sum + s.userScore, 0) / c.sourceShows.length;

    // Co-occurrence multiplier (frequency)
    const frequencyMultiplier = 1 + (c.sourceShows.length - 1) * 0.25;

    // Community votes weight (ln(1 + votes) to avoid high vote outliers dominating entirely)
    const votesWeight = Math.log(1 + c.votes) * 1.5;

    // Combine factors
    let finalScore = (avgSourceScore * 5 + votesWeight * 3) * frequencyMultiplier;

    // Apply cap and normalize to a percentage-like match score (0-100)
    // Map to a reasonable range where top suggestions are between 75% and 99%
    let matchScore = Math.round(Math.min(99, Math.max(50, 60 + finalScore)));

    // Generate user-friendly matching reasons
    const reasons: string[] = [];
    if (c.sourceShows.length > 1) {
      reasons.push(
        `Highly recommended across ${c.sourceShows.length} of your watched shows, including ${c.sourceShows[0].title} and ${c.sourceShows[1].title}.`
      );
    } else {
      reasons.push(
        `Recommended based on your rating of ${c.sourceShows[0].userScore}/10 for ${c.sourceShows[0].title}.`
      );
    }

    if (c.votes > 15) {
      reasons.push(`${c.votes} members on MyAnimeList also recommend this combination.`);
    }

    return {
      mal_id: c.mal_id,
      title: c.title,
      image_url: c.image_url,
      matchScore: matchScore,
      reasons: reasons,
      sourceShows: c.sourceShows
    };
  });

  // Sort descending by match score, then by votes
  return rankedList.sort((a, b) => b.matchScore - a.matchScore || b.sourceShows.length - a.sourceShows.length);
}
