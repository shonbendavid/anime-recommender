import type { MALAnimeListItem, JikanRecommendationItem, ParsedRecommendation, UserStats } from './types';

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
    if (item.status === 'completed') totalCompleted++;
    if (item.status === 'watching') totalWatching++;

    if (item.score > 0) {
      totalScore += item.score;
      ratedCount++;
      const rounded = Math.round(item.score);
      if (scoreDistribution[rounded] !== undefined) {
        scoreDistribution[rounded]++;
      }
    }

    item.anime.genres?.forEach((genre) => {
      const name = genre.name;
      genreCounts[name] = (genreCounts[name] || 0) + 1;

      if (item.score > 0) {
        if (!genreScores[name]) genreScores[name] = { totalScore: 0, count: 0 };
        genreScores[name].totalScore += item.score;
        genreScores[name].count += 1;
      }
    });

    item.anime.studios?.forEach((studio) => {
      const name = studio.name;
      studioCounts[name] = (studioCounts[name] || 0) + 1;
    });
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

// takes raw jikan recs and outputs a ranked list of suggestions the user hasn't seen
export function generateRecommendationCandidates(
  animeList: MALAnimeListItem[],
  recommendationsBySource: { [sourceId: number]: JikanRecommendationItem[] }
): ParsedRecommendation[] {
  const watchedIds = new Set<number>(animeList.map(item => item.anime.mal_id));
  const candidates: { [mal_id: number]: TempCandidate } = {};

  Object.keys(recommendationsBySource).forEach((srcIdStr) => {
    const sourceId = Number(srcIdStr);
    const sourceItem = animeList.find(item => item.anime.mal_id === sourceId);
    if (!sourceItem) return;

    const userScore = sourceItem.score || 7; // default to 7 if they didn't rate it

    (recommendationsBySource[sourceId] || []).forEach((rec) => {
      const recId = rec.entry.mal_id;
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
        title: sourceItem.anime.title,
        userScore
      });
    });
  });

  const rankedList: ParsedRecommendation[] = Object.values(candidates).map((c) => {
    // scoring is a bit janky but works ok:
    // base = avg user rating of source shows
    // frequency bonus if multiple shows point here
    // community votes adds a small log-scaled bump
    // TODO: maybe weight by how similar the genres are someday

    const avgSourceScore = c.sourceShows.reduce((sum, s) => sum + s.userScore, 0) / c.sourceShows.length;
    const frequencyMultiplier = 1 + (c.sourceShows.length - 1) * 0.25;
    const votesWeight = Math.log(1 + c.votes) * 1.5;

    let finalScore = (avgSourceScore * 5 + votesWeight * 3) * frequencyMultiplier;
    let matchScore = Math.round(Math.min(99, Math.max(50, 60 + finalScore)));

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
      matchScore,
      reasons,
      sourceShows: c.sourceShows
    };
  });

  return rankedList.sort((a, b) => b.matchScore - a.matchScore || b.sourceShows.length - a.sourceShows.length);
}
