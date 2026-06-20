import React, { useState, useEffect } from 'react'
import Login from './components/Login'
import Recommendations from './components/Recommendations'

export default function App() {
  const [token, setToken] = useState<string | null>(null)

  useEffect(() => {
    // If running in Electron, try to read stored token from main process keytar
    async function checkStored() {
      try {
        if ((window as any).electronAPI?.oauthGetToken) {
          const t = await (window as any).electronAPI.oauthGetToken()
          if (t) setToken(t)
        }
      } catch (err) {
        console.warn('Failed to get stored token', err)
      }
    }

    checkStored()
  }, [])

  const logout = async () => {
    try {
      if ((window as any).electronAPI?.oauthClearToken) {
        await (window as any).electronAPI.oauthClearToken()
      }
    } catch (err) {
      console.warn('Failed to clear token', err)
    }
    setToken(null)
  }

  return (
    <div style={{ padding: 24 }}>
      {!token ? (
        <Login onToken={(t) => setToken(t)} />
      ) : (
        <div>
          <button onClick={logout} style={{ float: 'right' }}>
            Logout
          </button>
          <Recommendations accessToken={token} />
        </div>
      )}
    </div>
  )
}
