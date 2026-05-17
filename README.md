# 🎬 WatchLens

AI-powered Indian movie discovery app — live data from TMDB, updated weekly.

## Features

- 🔥 **Live data** from The Movie Database (TMDB) API — movies update automatically
- 🎭 **5 Indian languages** — Telugu, Hindi, Tamil, Malayalam, Kannada + English
- ✦ **For You** — set your preferences and get personalized match scores
- 🔍 **Search** across all Indian films in real time
- 🗓 **Now Playing & Upcoming** — know what's in theatres this week
- 🎞 **Movie details** — cast, trailer link, similar films

---

## Setup (5 minutes)

### Step 1 — Get a free TMDB API key

1. Sign up at https://www.themoviedb.org/signup (free)
2. Go to **Settings → API → Create → Developer**
3. Fill in any app name/description (e.g. "WatchLens personal")
4. Copy your **API Read Access Token** (the long JWT-style token, NOT the short API key)

### Step 2 — Add the token to the project

1. In the project folder, rename `.env.example` → `.env`
2. Open `.env` and replace `your_tmdb_bearer_token_here` with your token:

```
REACT_APP_TMDB_TOKEN=eyJhbGciOiJIUzI1NiJ9.eyJhdWQiOiI...
```

### Step 3 — Install & run

```bash
npm install
npm start
```

The app opens at http://localhost:3000 🎉

---

## Project Structure

```
watchlens/
├── src/
│   ├── services/
│   │   └── tmdb.js          ← TMDB API calls
│   ├── hooks/
│   │   └── useMovies.js     ← Data fetching logic
│   ├── App.js               ← Main UI
│   └── App.css              ← Styles
├── public/
│   └── index.html
├── .env.example             ← Copy → .env and add your token
└── package.json
```

---

## Building for production

```bash
npm run build
```

Produces an optimised build in `build/` ready to deploy on Vercel, Netlify, etc.

---

## Data refresh

Movie data refreshes every time the app loads. Use the **↻ button** in the header to manually refresh at any time.

TMDB updates its data daily, so new releases and weekly trending will always be current.
