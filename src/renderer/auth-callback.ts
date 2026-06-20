// Minimal handler to extract code from query and exchange for token (placeholder)

export async function handleAuthCallback() {
  const params = new URLSearchParams(window.location.search)
  const code = params.get('code')
  if (!code) return null

  // Exchange code for token via server or directly (not recommended to do client-side)
  // Developer should implement a secure backend to handle MAL client secret and token exchange.

  return code
}
