import { useState, useCallback } from 'react';
import type { MALUserProfile, MALAnimeListItem, JikanRecommendationItem, ParsedRecommendation, JikanAnime } from '../utils/types';
import { generateRecommendationCandidates } from '../utils/recommendationEngine';

const CACHE_EXPIRY = 24 * 60 * 60 * 1000;

interface ProgressState {
  current: number;
  total: number;
  statusText: string;
}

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

  // jikan rate limits are annoying, wrapping fetch with basic retry logic
  const fetchWithRetry = async (url: string, retries = 2, delayMs = 2000): Promise<any> => {
    for (let i = 0; i <= retries; i++) {
      try {
        const response = await fetch(url);

        if (response.status === 429) {
          console.warn(`rate limited on ${url}, waiting ${delayMs}ms...`);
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

      setProgress({ current: 1, total: 100, statusText: `Fetching profile for ${username}...` });
      let profile: MALUserProfile;
      try {
        profile = await fetchWithRetry(`https://api.jikan.moe/v4/users/${username}/full`);
      } catch (e: any) {
        if (e.message?.includes('404') || e.toString()?.includes('404')) {
          throw new Error(`User "${username}" not found on MyAnimeList.`);
        }
        throw new Error(`Couldn't reach MyAnimeList: ${e.message || e}`);
      }
      await sleep(450);

      setProgress({ current: 3, total: 100, statusText: 'Fetching watch list...' });
      let allAnimeItems: MALAnimeListItem[] = [];
      let offset = 0;
      let hasMore = true;

      while (hasMore) {
        setProgress({
          current: 5,
          total: 100,
          statusText: `Loading watch history (page ${Math.floor(offset / 300) + 1})...`
        });

        const url = `/api-mal/animelist/${username}/load.json?offset=${offset}`;
        const response = await fetch(url);

        if (response.status === 404) {
          hasMore = false;
          break;
        }

        if (!response.ok) {
          throw new Error('Failed to load anime list — is your MAL profile public?');
        }

        const items: any[] = await response.json();

        if (!items || items.length === 0) {
          hasMore = false;
          break;
        }

        const parsedItems: MALAnimeListItem[] = items.map((item: any) => {
          // MAL status codes: 1=watching, 2=completed, 3=onhold, 4=dropped, 6=ptw
          let statusStr = 'completed';
          if (item.status === 1) statusStr = 'watching';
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

        const filtered = parsedItems.filter(item => item.status === 'completed' || item.status === 'watching');
        allAnimeItems = [...allAnimeItems, ...filtered];

        if (items.length < 300) {
          hasMore = false;
        } else {
          offset += 300;
          await sleep(500);
        }
      }

      if (allAnimeItems.length === 0) {
        throw new Error(`No completed or watching anime found for "${username}".`);
      }

      const rankedWatched = [...allAnimeItems].sort((a, b) => (b.score || 0) - (a.score || 0));
      const sourceAnimeCount = Math.min(limit, rankedWatched.length);
      const topAnimeToQuery = rankedWatched.slice(0, sourceAnimeCount);

      const recommendationsBySource: { [sourceId: number]: JikanRecommendationItem[] } = {};
      const totalSteps = sourceAnimeCount + 12;

      for (let i = 0; i < sourceAnimeCount; i++) {
        const item = topAnimeToQuery[i];
        const animeId = item.anime.mal_id;
        const animeTitle = item.anime.title;

        setProgress({
          current: Math.round(10 + (i / totalSteps) * 70),
          total: 100,
          statusText: `Analyzing: "${animeTitle.substring(0, 25)}${animeTitle.length > 25 ? '...' : ''}" (${i + 1}/${sourceAnimeCount})`
        });

        try {
          const recData = await fetchWithRetry(`https://api.jikan.moe/v4/anime/${animeId}/recommendations`);
          recommendationsBySource[animeId] = recData || [];
        } catch (err) {
          console.error(`skipping recs for ${animeTitle}:`, err);
          recommendationsBySource[animeId] = [];
        }

        await sleep(450);
      }

      setProgress({ current: 85, total: 100, statusText: 'Crunching the numbers...' });
      const candidates = generateRecommendationCandidates(allAnimeItems, recommendationsBySource);

      if (candidates.length === 0) {
        throw new Error('No recommendations generated — try rating more anime on your list.');
      }

      // only fetch full details for the top 12, the rest don't need it
      const topRecLimit = 12;
      const finalRecommendations: ParsedRecommendation[] = [];
      const topCandidates = candidates.slice(0, topRecLimit);

      for (let i = 0; i < topCandidates.length; i++) {
        const rec = topCandidates[i];

        setProgress({
          current: Math.round(85 + (i / topRecLimit) * 12),
          total: 100,
          statusText: `Getting details for "${rec.title.substring(0, 22)}${rec.title.length > 22 ? '...' : ''}" (${i + 1}/${topCandidates.length})`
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
          console.error(`couldn't load details for ${rec.title}:`, err);
          finalRecommendations.push(rec);
        }

        await sleep(450);
      }

      setUserProfile(profile);
      setAnimeList(allAnimeItems);
      setRecommendations(finalRecommendations);

      localStorage.setItem(cacheKeyProfile, JSON.stringify(profile));
      localStorage.setItem(cacheKeyList, JSON.stringify(allAnimeItems));
      localStorage.setItem(cacheKeyRecs, JSON.stringify(finalRecommendations));
      localStorage.setItem(cacheTimestampKey, Date.now().toString());

      setProgress({ current: 100, total: 100, statusText: 'Done!' });
      setLoading(false);
    } catch (err: any) {
      console.error(err);
      setError(err.message || 'Something went wrong fetching your data.');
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
