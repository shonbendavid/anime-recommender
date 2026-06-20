import axios from 'axios'

const MAL_API_BASE = 'https://api.myanimelist.net/v2'

export interface UserAnime {
  id: number
  title: string
  score: number
  status: string
}

export async function fetchUserList(accessToken: string): Promise<UserAnime[]> {
  const res = await axios.get(`${MAL_API_BASE}/users/@me/animelist`, {
    headers: { Authorization: `Bearer ${accessToken}` },
    params: { limit: 300 }
  })

  const items = res.data?.data || []
  // Map MAL response shape to UserAnime[]
  return items.map((it: any) => ({
    id: it.node?.id,
    title: it.node?.title,
    score: typeof it.list_status?.score === 'number' ? it.list_status.score : 0,
    status: it.list_status?.status || 'unknown'
  }))
}

export async function fetchRecommendations(accessToken: string) {
  // MAL doesn't provide a single endpoint for "recommended for you"; use ranking + simple filters as placeholder
  const res = await axios.get(`${MAL_API_BASE}/anime/ranking`, { headers: { Authorization: `Bearer ${accessToken}` }, params: { limit: 100 } })
  return res.data
}
