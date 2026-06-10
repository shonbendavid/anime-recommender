import { useState, useCallback } from 'react';
import type { MALUserProfile, MALAnimeListItem, JikanRecommendationItem, ParsedRecommendation, JikanAnime } from '../utils/types';
import { generateRecommendationCandidates } from '../utils/recommendationEngine';

const CACHE_EXPIRY = 24 * 60 * 60 * 1000; // 24 hours in milliseconds

interface ProgressState {
  current: number;
  total: number;
  statusText: string;
}

// Utility function to wait for a given duration
const sleep = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

export function useMALData() {
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [progress, setProgress] = useState<ProgressState>({ current: 0, total: 0, statusText: '' });
  const [userProfile, setUserProfile] = useState<MALUserProfile | null>(null);
  const [animeList, setAnimeList] = useState<MALAnimeListItem[]>([]);
  const [recommendations, setRecommendations] = useState<ParsedRecommendation[]>([]);

  const resetData = useCallback(() => {
    setUserProfile(null);
    setAnimeList([]);
    setRecommendations([]);
    setError(null);
    setLoading(false);
  }, []);

  const fetchWithRetry = async (url: string, retries = 2, delayMs = 2000): Promise<any> => {
    for (let i = 0; i <= retries; i++) {
      try {
        const response = await fetch(url);
        
        if (response.status === 429) {
          // Rate limited, wait and retry
          console.warn(`Jikan API rate limited (429) on ${url}. Retrying in ${delayMs}ms...`);
          await sleep(delayMs);
          continue;
        }

        if (!response.ok) {
          throw new Error(`API returned status ${response.status}`);
        }

        const data = await response.json();
        return data.data;
      } catch (err) {
        if (i === retries) throw err;
        await sleep(delayMs);
      }
    }
  };

  const fetchMALData = useCallback(async (username: string, limit: 10 | 100) => {
    setLoading(true);
    setError(null);
    setProgress({ current: 0, total: 100, statusText: 'Initializing connection...' });

    const cacheKeyProfile = `mal_nexus_profile_${username.toLowerCase()}`;
    const cacheKeyList = `mal_nexus_list_${username.toLowerCase()}`;
    const cacheKeyRecs = `mal_nexus_recs_${username.toLowerCase()}_${limit}`;
    const cacheTimestampKey = `mal_nexus_ts_${username.toLowerCase()}_${limit}`;

    try {
      // 1. Check Caching
      const cachedTS = localStorage.getItem(cacheTimestampKey);
      const isCacheValid = cachedTS && Date.now() - Number(cachedTS) < CACHE_EXPIRY;

      if (isCacheValid) {
        const cachedProfile = localStorage.getItem(cacheKeyProfile);
        const cachedList = localStorage.getItem(cacheKeyList);
        const cachedRecs = localStorage.getItem(cacheKeyRecs);

        if (cachedProfile && cachedList && cachedRecs) {
          setProgress({ current: 100, total: 100, statusText: 'Loading cached data...' });
          setUserProfile(JSON.parse(cachedProfile));
          setAnimeList(JSON.parse(cachedList));
          setRecommendations(JSON.parse(cachedRecs));
          setLoading(false);
          return;
        }
      }

      // 2. Fetch User Profile
      setProgress({ current: 1, total: 100, statusText: `Fetching user profile for ${username}...` });
      let profile: MALUserProfile;
      try {
        profile = await fetchWithRetry(`https://api.jikan.moe/v4/users/${username}/full`);
      } catch (e: any) {
        if (e.message?.includes('404') || e.toString()?.includes('404')) {
          throw new Error(`MyAnimeList user "${username}" was not found. Please verify the username.`);
        }
        throw new Error(`Failed to contact MyAnimeList: ${e.message || e}`);
      }
      await sleep(450); // Jikan limit helper

      // 3. Fetch User Completed & Watching Anime List
      setProgress({ current: 3, total: 100, statusText: 'Fetching watch list...' });
      let allAnimeItems: MALAnimeListItem[] = [];
      let offset = 0;
      let hasMore = true;

      while (hasMore) {
        setProgress({ 
          current: 5, 
          total: 100, 
          statusText: `Retrieving watch list (offset ${offset})...` 
        });

        const url = `/api-mal/animelist/${username}/load.json?offset=${offset}`;
        const response = await fetch(url);
        
        if (response.status === 404) {
          hasMore = false;
          break;
        }

        if (!response.ok) {
          throw new Error('Failed to retrieve anime list from MyAnimeList. Please ensure your profile list is public.');
        }

        const items: any[] = await response.json();
        
        if (!items || items.length === 0) {
          hasMore = false;
          break;
        }

        const parsedItems: MALAnimeListItem[] = items.map((item: any) => {
          let statusStr = 'completed';
          if (item.status === 1) statusStr = 'watching';
          else if (item.status === 2) statusStr = 'completed';
          else if (item.status === 3) statusStr = 'onhold';
          else if (item.status === 4) statusStr = 'dropped';
          else if (item.status === 6) statusStr = 'plan_to_watch';

          return {
            score: item.score || 0,
            status: statusStr,
            anime: {
              mal_id: item.anime_id,
              title: item.anime_title,
              images: {
                jpg: {
                  image_url: item.anime_image_path,
                  large_image_url: item.anime_image_path
                }
              },
              type: item.anime_media_type_string || 'TV',
              episodes: item.anime_num_episodes || 0,
              score: item.anime_score_val || 0,
              genres: item.genres?.map((g: any) => ({
                mal_id: g.id,
                type: 'anime',
                name: g.name
              })) || [],
              studios: item.anime_studios ? [{ mal_id: 0, type: 'studio', name: item.anime_studios }] : [],
              synopsis: ''
            }
          };
        });

        // Filter for completed and watching only to keep recommendations relevant
        const filtered = parsedItems.filter(item => item.status === 'completed' || item.status === 'watching');
        allAnimeItems = [...allAnimeItems, ...filtered];

        if (items.length < 300) {
          hasMore = false;
        } else {
          offset += 300;
          await sleep(500); // Throttling helper
        }
      }

      if (allAnimeItems.length === 0) {
        throw new Error(`User "${username}" does not have any completed or watching anime on MyAnimeList.`);
      }

      // Sort watch list by score descending. Filter for items with a score or default.
      // We will select the top N anime to fetch recommendations for.
      const rankedWatched = [...allAnimeItems].sort((a, b) => (b.score || 0) - (a.score || 0));
      const sourceAnimeCount = Math.min(limit, rankedWatched.length);
      const topAnimeToQuery = rankedWatched.slice(0, sourceAnimeCount);

      // 4. Fetch recommendations for top anime
      const recommendationsBySource: { [sourceId: number]: JikanRecommendationItem[] } = {};
      const totalSteps = sourceAnimeCount + 12; // top anime queries + 12 detail queries for top items

      for (let i = 0; i < sourceAnimeCount; i++) {
        const item = topAnimeToQuery[i];
        const animeId = item.anime.mal_id;
        const animeTitle = item.anime.title;

        setProgress({
          current: Math.round(10 + (i / totalSteps) * 70),
          total: 100,
          statusText: `Analyzing matches for: "${animeTitle.substring(0, 25)}${animeTitle.length > 25 ? '...' : ''}" (${i + 1}/${sourceAnimeCount})`
        });

        try {
          const recData = await fetchWithRetry(`https://api.jikan.moe/v4/anime/${animeId}/recommendations`);
          recommendationsBySource[animeId] = recData || [];
        } catch (err) {
          console.error(`Skipping recommendations for ${animeTitle} due to error:`, err);
          recommendationsBySource[animeId] = [];
        }

        // Delay to prevent Jikan rate limits (450ms)
        await sleep(450);
      }

      // Generate recommendation candidates using our ranking engine
      setProgress({ current: 85, total: 100, statusText: 'Synthesizing recommendations...' });
      const candidates = generateRecommendationCandidates(allAnimeItems, recommendationsBySource);

      if (candidates.length === 0) {
        throw new Error('Could not generate recommendations. Make sure your watched list has rated titles.');
      }

      // 5. Fetch full details (genres, synopsis, studio, trailers) for the top 12 recommendations only
      const topRecLimit = 12;
      const finalRecommendations: ParsedRecommendation[] = [];
      const topCandidates = candidates.slice(0, topRecLimit);

      for (let i = 0; i < topCandidates.length; i++) {
        const rec = topCandidates[i];
        
        setProgress({
          current: Math.round(85 + (i / topRecLimit) * 12),
          total: 100,
          statusText: `Fetching details for recommendation: "${rec.title.substring(0, 22)}${rec.title.length > 22 ? '...' : ''}" (${i + 1}/${topCandidates.length})`
        });

        try {
          const details: JikanAnime = await fetchWithRetry(`https://api.jikan.moe/v4/anime/${rec.mal_id}`);
          if (details) {
            finalRecommendations.push({
              ...rec,
              genres: details.genres?.map(g => g.name) || [],
              studios: details.studios?.map(s => s.name) || [],
              synopsis: details.synopsis || 'No synopsis available.',
              trailer_embed_url: details.trailer?.embed_url || undefined,
              mal_score: details.score || undefined,
              type: details.type || undefined,
              episodes: details.episodes || undefined
            });
          }
        } catch (err) {
          console.error(`Error loading details for recommended show ${rec.title}:`, err);
          // If we fail to fetch details, we push it with whatever info we have
          finalRecommendations.push(rec);
        }

        await sleep(450);
      }

      // Save to states
      setUserProfile(profile);
      setAnimeList(allAnimeItems);
      setRecommendations(finalRecommendations);

      // Save to localStorage cache
      localStorage.setItem(cacheKeyProfile, JSON.stringify(profile));
      localStorage.setItem(cacheKeyList, JSON.stringify(allAnimeItems));
      localStorage.setItem(cacheKeyRecs, JSON.stringify(finalRecommendations));
      localStorage.setItem(cacheTimestampKey, Date.now().toString());

      setProgress({ current: 100, total: 100, statusText: 'Complete!' });
      setLoading(false);
    } catch (err: any) {
      console.error(err);
      setError(err.message || 'An unexpected error occurred while fetching data.');
      setLoading(false);
    }
  }, []);

  return {
    loading,
    error,
    progress,
    userProfile,
    animeList,
    recommendations,
    fetchMALData,
    resetData
  };
}
