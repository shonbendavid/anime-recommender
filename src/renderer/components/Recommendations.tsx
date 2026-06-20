import React, { useEffect, useState } from 'react'
import { fetchUserList, fetchRecommendations, UserAnime } from '../api/mal'

type Props = { accessToken: string }

type RecItem = { id: number; title: string }

export default function Recommendations({ accessToken }: Props) {
  const [list, setList] = useState<UserAnime[]>([])
  const [recs, setRecs] = useState<RecItem[]>([])

  useEffect(() => {
    async function fetchData() {
      try {
        const userList = await fetchUserList(accessToken)
        setList(userList)

        const recData = await fetchRecommendations(accessToken)
        const candidates = recData?.data || []

        const watchedIds = new Set(userList.map((i) => i.id))
        const filtered = candidates.filter((c: any) => c.node && !watchedIds.has(c.node.id))

        const mapped = filtered.slice(0, 50).map((c: any) => ({ id: c.node.id, title: c.node.title }))
        setRecs(mapped.slice(0, 20))
      } catch (err) {
        console.error(err)
      }
    }

    fetchData()
  }, [accessToken])

  return (
    <div>
      <h2>Your List</h2>
      <ul>
        {list.map((item) => (
          <li key={item.id}>
            {item.title} - Score: {item.score ?? 0} - Status: {item.status}
          </li>
        ))}
      </ul>

      <h2>Recommendations</h2>
      <ul>
        {recs.map((r) => (
          <li key={r.id}>{r.title}</li>
        ))}
      </ul>
    </div>
  )
}
