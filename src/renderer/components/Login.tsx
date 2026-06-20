import React, { useState } from 'react'

type Props = {
  onToken: (token: string) => void
}

export default function Login({ onToken }: Props) {
  const [loading, setLoading] = useState(false)

  const startOAuth = async () => {
    setLoading(true)
    try {
      // Prefer using the secure main-process flow when available
      if ((window as any).electronAPI?.oauthStart) {
        const token = await (window as any).electronAPI.oauthStart()
        if (token) {
          onToken(token)
        } else {
          alert('Authentication failed or was cancelled')
        }
      } else {
        // Fallback for web: open the MAL authorize URL
        const clientId = import.meta.env.VITE_MAL_CLIENT_ID
        const redirectUri = import.meta.env.VITE_MAL_REDIRECT_URI || 'http://localhost:5173/auth/callback'
        const url = `https://myanimelist.net/v1/oauth2/authorize?response_type=code&client_id=${clientId}&redirect_uri=${encodeURIComponent(
          redirectUri
        )}`

        if ((window as any).electronAPI?.openOAuthUrl) {
          ;(window as any).electronAPI.openOAuthUrl(url)
        } else {
          window.location.href = url
        }
      }
    } catch (err) {
      console.error(err)
      alert('Authentication error — see console for details')
    } finally {
      setLoading(false)
    }
  }

  return (
    <div>
      <h2>Login with MyAnimeList</h2>
      <button onClick={startOAuth} disabled={loading}>
        {loading ? 'Opening...' : 'Login with MAL'}
      </button>
    </div>
  )
}
