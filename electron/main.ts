import { app, BrowserWindow, ipcMain } from 'electron'
import * as path from 'path'
import axios from 'axios'
import * as http from 'http'
import keytar from 'keytar'

function createWindow() {
  const mainWindow = new BrowserWindow({
    width: 1024,
    height: 768,
    webPreferences: {
      preload: path.join(__dirname, 'preload.js'),
      nodeIntegration: false,
      contextIsolation: true
    }
  })

  const startUrl = process.env.ELECTRON_START_URL || `file://${path.join(__dirname, '../renderer/index.html')}`
  mainWindow.loadURL(startUrl)
}

app.whenReady().then(() => {
  createWindow()

  app.on('activate', function () {
    if (BrowserWindow.getAllWindows().length === 0) createWindow()
  })
})

app.on('window-all-closed', function () {
  if (process.platform !== 'darwin') app.quit()
})

async function startAuthFlow(): Promise<string | null> {
  const clientId = process.env.MAL_CLIENT_ID
  const clientSecret = process.env.MAL_CLIENT_SECRET
  if (!clientId || !clientSecret) {
    console.error('MAL_CLIENT_ID or MAL_CLIENT_SECRET not set in environment')
    return null
  }

  const port = 5174
  const redirectUri = `http://localhost:${port}/callback`

  const authUrl = `https://myanimelist.net/v1/oauth2/authorize?response_type=code&client_id=${clientId}&redirect_uri=${encodeURIComponent(
    redirectUri
  )}`

  // Start temporary HTTP server to capture the redirect with code
  const server = http.createServer()

  const codePromise: Promise<string> = new Promise((resolve, reject) => {
    server.on('request', (req, res) => {
      try {
        if (!req.url) return
        const urlObj = new URL(req.url, `http://localhost:${port}`)
        if (urlObj.pathname === '/callback') {
          const code = urlObj.searchParams.get('code')
          res.writeHead(200, { 'Content-Type': 'text/html' })
          res.end('<html><body><h2>Authorization complete. You may close this window.</h2></body></html>')
          if (code) {
            resolve(code)
          } else {
            reject(new Error('No code in callback'))
          }
        } else {
          res.writeHead(404)
          res.end()
        }
      } catch (err) {
        reject(err)
      }
    })

    server.listen(port, () => {
      // open external browser
      const { shell } = require('electron')
      shell.openExternal(authUrl)
    })
  })

  let code: string
  try {
    code = await codePromise
  } finally {
    server.close()
  }

  // Exchange code for token
  try {
    const tokenRes = await axios.post(
      'https://myanimelist.net/v1/oauth2/token',
      new URLSearchParams({
        grant_type: 'authorization_code',
        client_id: clientId,
        client_secret: clientSecret,
        code,
        redirect_uri: redirectUri
      }).toString(),
      { headers: { 'Content-Type': 'application/x-www-form-urlencoded' } }
    )

    const accessToken = tokenRes.data?.access_token
    const refreshToken = tokenRes.data?.refresh_token
    const expiresIn = tokenRes.data?.expires_in
    if (accessToken) {
      const creds = {
        access_token: accessToken,
        refresh_token: refreshToken || null,
        expires_in: typeof expiresIn === 'number' ? expiresIn : Number(expiresIn) || 0,
        obtained_at: Math.floor(Date.now() / 1000)
      }
      try {
        await keytar.setPassword('anime-recommender', 'mal-credentials', JSON.stringify(creds))
        // keep legacy key for compatibility
        await keytar.setPassword('anime-recommender', 'mal-access-token', accessToken)
      } catch (e) {
        console.warn('Failed to store token in keytar', e)
      }
    }
    return accessToken || null
  } catch (err) {
    console.error('Token exchange failed', err)
    return null
  }
}

// Helpers for credential storage and refresh
async function getStoredCredentials(): Promise<any | null> {
  try {
    const json = await keytar.getPassword('anime-recommender', 'mal-credentials')
    if (json) return JSON.parse(json)
    const legacy = await keytar.getPassword('anime-recommender', 'mal-access-token')
    if (legacy) return { access_token: legacy, refresh_token: null, expires_in: 0, obtained_at: 0 }
    return null
  } catch (e) {
    console.error('Failed to read credentials from keytar', e)
    return null
  }
}

async function setStoredCredentials(creds: any) {
  try {
    await keytar.setPassword('anime-recommender', 'mal-credentials', JSON.stringify(creds))
    if (creds.access_token) await keytar.setPassword('anime-recommender', 'mal-access-token', creds.access_token)
  } catch (e) {
    console.warn('Failed to write credentials to keytar', e)
  }
}

async function refreshAccessToken(creds: any): Promise<string | null> {
  const clientId = process.env.MAL_CLIENT_ID
  const clientSecret = process.env.MAL_CLIENT_SECRET
  if (!clientId || !clientSecret) {
    console.error('MAL_CLIENT_ID or MAL_CLIENT_SECRET not set in environment (refresh)')
    return null
  }
  if (!creds?.refresh_token) {
    console.warn('No refresh token available')
    return null
  }

  try {
    const res = await axios.post(
      'https://myanimelist.net/v1/oauth2/token',
      new URLSearchParams({
        grant_type: 'refresh_token',
        client_id: clientId,
        client_secret: clientSecret,
        refresh_token: creds.refresh_token
      }).toString(),
      { headers: { 'Content-Type': 'application/x-www-form-urlencoded' } }
    )

    const newAccess = res.data?.access_token
    const newRefresh = res.data?.refresh_token || creds.refresh_token
    const newExpires = res.data?.expires_in || creds.expires_in || 0
    const newCreds = {
      access_token: newAccess,
      refresh_token: newRefresh,
      expires_in: typeof newExpires === 'number' ? newExpires : Number(newExpires) || 0,
      obtained_at: Math.floor(Date.now() / 1000)
    }
    await setStoredCredentials(newCreds)
    return newAccess || null
  } catch (e) {
    console.error('Failed to refresh access token', e)
    return null
  }
}

ipcMain.handle('oauth-start', async () => {
  const token = await startAuthFlow()
  return token
})

ipcMain.handle('oauth-get-token', async () => {
  const creds = await getStoredCredentials()
  if (!creds) return null

  // If expires_in is present and non-zero, check expiry and refresh if within 60s
  const now = Math.floor(Date.now() / 1000)
  if (creds.expires_in && creds.expires_in > 0) {
    if (now >= creds.obtained_at + creds.expires_in - 60) {
      const refreshed = await refreshAccessToken(creds)
      return refreshed
    }
  }

  return creds.access_token || null
})

ipcMain.handle('oauth-clear-token', async () => {
  try {
    await keytar.deletePassword('anime-recommender', 'mal-credentials')
    await keytar.deletePassword('anime-recommender', 'mal-access-token')
    return true
  } catch (e) {
    console.error('Failed to clear token from keytar', e)
    return false
  }
})
