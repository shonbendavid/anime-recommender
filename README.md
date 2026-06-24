# anime-recommender

a side project i built to finally get personalized anime recommendations based on my actual MAL history instead of those generic "top 50 anime" lists

## what it does

- enter your myanimelist username
- it pulls your watch history and scores via the jikan API
- figures out what you actually like (genres, studios, ratings) and finds stuff you haven't seen yet
- shows a dashboard with your stats + a grid of recommendations with match scores

## stack

- react + typescript + vite
- jikan v4 (MAL unofficial API)
- vanilla CSS (no tailwind, too lazy to set it up)
- localStorage for caching so it doesn't spam the API every refresh

## running locally

```bash
npm install
npm run dev
```

## notes / known issues

- jikan has a rate limit so fetching 100 anime takes ~45 seconds, just let it run
- the match score algorithm is pretty rough, might tweak it later
- if your MAL list is private it won't work obviously
- caching is 24h so if you update your list you'll need to clear localStorage

## TODO

- [ ] add pagination for the recommendations grid
- [ ] better error handling for when jikan is down
- [ ] maybe add manga recommendations someday idk
