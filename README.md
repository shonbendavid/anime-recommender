# Anime Recommender (Electron + Vite + React + TypeScript)

This project is a starter Electron desktop application that integrates with MyAnimeList (MAL) to fetch a user's anime list and provide simple recommendations.

Requirements
- Node.js 18+ (or a recent LTS)
- npm

Quick setup
1. Copy `.env.example` to `.env` and fill in your MAL credentials:
   - MAL_CLIENT_ID
   - MAL_CLIENT_SECRET
   - (optional) MAL_REDIRECT_URI — not required for the built-in Electron flow

2. Install dependencies:

   npm install

3. Run the app in development:

   npm run dev

What the app does
- Uses an OAuth 2.0 flow with MyAnimeList to obtain an access token. The token exchange and storage happen in the Electron main process (not in the renderer) to keep the client secret out of the UI.
- Tokens are stored securely using the OS credential store via `keytar`.
- The renderer reads tokens via a secure preload bridge (`electronAPI.oauthGetToken`) and requests a login via (`electronAPI.oauthStart`).

MAL developer registration and redirect URI
- Register an application with MyAnimeList: https://myanimelist.net/apiconfig
- For the built-in Electron flow the app uses a local redirect URI: `http://localhost:5174/callback`.
  - Add that URI to the app's allowed redirect URIs in MAL developer settings.
- If you prefer web-based flow or testing in the browser, set `MAL_REDIRECT_URI` in `.env` to a valid redirect (for example `http://localhost:5173/auth/callback`) and update your MAL app registration accordingly.

Environment variables (.env)
- Use `.env` or your OS environment variables to supply MAL_CLIENT_ID and MAL_CLIENT_SECRET. Do not commit them to source control.
- `.env.example` is included as a template.

Security notes
- The client secret is used only in the Electron main process during the token exchange.
- Access tokens and refresh tokens are persisted in the OS credential store (keytar). This is more secure than writing tokens to disk.
- Do not embed client secrets in the renderer.

Packaging
- The project includes an `electron-builder` configuration in `package.json`. Build the renderer (`npm run build:renderer`) and then run `npm run build:electron` to produce distributables.

Developer notes
- The code contains a minimal recommendation algorithm and example React components in `src/renderer/components`.
- Use `src/renderer/api/mal.ts` to make MAL API calls; that file exposes `fetchUserList` and `fetchRecommendations` helpers.

Troubleshooting
- If token exchange fails, ensure MAL_CLIENT_ID and MAL_CLIENT_SECRET are correctly set and the redirect URI registered in MAL matches the one used by the app.
- On Windows, native modules like `keytar` may require build tools. If `npm install` fails, run:

  npm install --global windows-build-tools

Then retry `npm install`.

License: MIT
