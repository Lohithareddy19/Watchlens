// src/services/tmdb.js
// TMDB API v3 — https://developer.themoviedb.org/docs

const BASE_URL = "https://api.themoviedb.org/3";
const IMG_BASE = "https://image.tmdb.org/t/p";

// Language codes for Indian languages on TMDB
export const LANGUAGES = {
  en: { label: "English", code: "en", region: "IN" },
  hi: { label: "Hindi",   code: "hi", region: "IN" },
  te: { label: "Telugu",  code: "te", region: "IN" },
  ta: { label: "Tamil",   code: "ta", region: "IN" },
  ml: { label: "Malayalam", code: "ml", region: "IN" },
  kn: { label: "Kannada", code: "kn", region: "IN" },
};

export const POSTER_URL  = (path, size = "w342")  => path ? `${IMG_BASE}/${size}${path}` : null;
export const BACKDROP_URL = (path, size = "w780") => path ? `${IMG_BASE}/${size}${path}` : null;

function getHeaders() {
  const token = process.env.REACT_APP_TMDB_TOKEN;
  if (!token || token === "your_tmdb_bearer_token_here") {
    throw new Error("TMDB_TOKEN_MISSING");
  }
  return {
    accept: "application/json",
    Authorization: `Bearer ${token}`,
  };
}

async function tmdbFetch(endpoint, params = {}) {
  const url = new URL(`${BASE_URL}${endpoint}`);
  Object.entries(params).forEach(([k, v]) => {
    if (v !== undefined && v !== null && v !== "") url.searchParams.set(k, v);
  });
  const res = await fetch(url.toString(), { headers: getHeaders() });
  if (!res.ok) throw new Error(`TMDB ${res.status}: ${res.statusText}`);
  return res.json();
}

// Fetch movies for a given language — newest first, multiple pages
export async function fetchMoviesByLanguage(langCode, page = 1) {
  return tmdbFetch("/discover/movie", {
    with_original_language: langCode,
    sort_by: "release_date.desc",
    "vote_count.gte": 10,
    include_adult: false,
    page,
    region: "IN",
  });
}

// Fetch currently trending (weekly)
export async function fetchTrending(page = 1) {
  return tmdbFetch("/trending/movie/week", { page });
}

// Fetch now-playing in India
export async function fetchNowPlaying(page = 1) {
  return tmdbFetch("/movie/now_playing", { region: "IN", page });
}

// Fetch upcoming in India
export async function fetchUpcoming(page = 1) {
  return tmdbFetch("/movie/upcoming", { region: "IN", page });
}

// Full text search with optional language filter
export async function searchMovies(query, langCode = "", page = 1) {
  return tmdbFetch("/search/movie", {
    query,
    include_adult: false,
    page,
    ...(langCode ? { with_original_language: langCode } : {}),
  });
}

// Movie details + credits + videos + watch providers in one go
export async function fetchMovieDetails(movieId) {
  return tmdbFetch(`/movie/${movieId}`, {
    append_to_response: "credits,videos,similar,watch/providers",
  });
}

// OTT platform configs — name → search/home URL
export const OTT_PLATFORMS = {
  // Indian + Global platforms
  8:   { name: "Netflix",        color: "#E50914", url: (t) => `https://www.netflix.com/search?q=${encodeURIComponent(t)}`,        logo: "🔴" },
  119: { name: "Amazon Prime",   color: "#00A8E1", url: (t) => `https://www.primevideo.com/search/ref=atv_nb_sr?phrase=${encodeURIComponent(t)}`, logo: "🔵" },
  337: { name: "Disney+ Hotstar",color: "#0C3F8A", url: (t) => `https://www.hotstar.com/in/search?q=${encodeURIComponent(t)}`,     logo: "🟦" },
  122: { name: "Hotstar",        color: "#0C3F8A", url: (t) => `https://www.hotstar.com/in/search?q=${encodeURIComponent(t)}`,     logo: "🟦" },
  220: { name: "Zee5",           color: "#7B2FBE", url: (t) => `https://www.zee5.com/search?q=${encodeURIComponent(t)}`,           logo: "🟣" },
  232: { name: "SonyLiv",        color: "#E6001E", url: (t) => `https://www.sonyliv.com/search/${encodeURIComponent(t)}`,          logo: "🔴" },
  237: { name: "SonyLiv",        color: "#E6001E", url: (t) => `https://www.sonyliv.com/search/${encodeURIComponent(t)}`,          logo: "🔴" },
  315: { name: "SonyLiv",        color: "#E6001E", url: (t) => `https://www.sonyliv.com/search/${encodeURIComponent(t)}`,          logo: "🔴" },
  191: { name: "JioCinema",      color: "#6D28D9", url: (t) => `https://www.jiocinema.com/search/${encodeURIComponent(t)}`,        logo: "🟣" },
  392: { name: "JioCinema",      color: "#6D28D9", url: (t) => `https://www.jiocinema.com/search/${encodeURIComponent(t)}`,        logo: "🟣" },
  11:  { name: "MUBI",           color: "#FF5A00", url: (t) => `https://mubi.com/en/in/films?q=${encodeURIComponent(t)}`,          logo: "🟠" },
  3:   { name: "Google Play",    color: "#34A853", url: (t) => `https://play.google.com/store/search?q=${encodeURIComponent(t)}&c=movies`, logo: "🟢" },
  2:   { name: "Apple TV",       color: "#555",    url: (t) => `https://tv.apple.com/search?term=${encodeURIComponent(t)}`,        logo: "⚫" },
  192: { name: "YouTube",        color: "#FF0000", url: (t) => `https://www.youtube.com/results?search_query=${encodeURIComponent(t)}+full+movie`, logo: "▶️" },
};

// Fallback search links shown when no provider data available
export function getFallbackLinks(title) {
  const q = encodeURIComponent(title);
  return [
    { name: "JioCinema",       color: "#6D28D9", logo: "🟣", url: `https://www.jiocinema.com/search/${q}` },
    { name: "Hotstar",         color: "#0C3F8A", logo: "🟦", url: `https://www.hotstar.com/in/search?q=${q}` },
    { name: "Netflix",         color: "#E50914", logo: "🔴", url: `https://www.netflix.com/search?q=${q}` },
    { name: "Amazon Prime",    color: "#00A8E1", logo: "🔵", url: `https://www.primevideo.com/search/ref=atv_nb_sr?phrase=${q}` },
    { name: "Zee5",            color: "#7B2FBE", logo: "🟣", url: `https://www.zee5.com/search?q=${q}` },
    { name: "SonyLiv",         color: "#E6001E", logo: "🔴", url: `https://www.sonyliv.com/search/${q}` },
  ];
}

// Genre list
export async function fetchGenres() {
  return tmdbFetch("/genre/movie/list", { language: "en-US" });
}

// Discover by genre
export async function fetchByGenre(genreId, langCode = "", page = 1) {
  return tmdbFetch("/discover/movie", {
    with_genres: genreId,
    ...(langCode ? { with_original_language: langCode } : {}),
    sort_by: "popularity.desc",
    include_adult: false,
    "vote_count.gte": 100,
    page,
  });
}

// Top rated Indian movies
export async function fetchTopRated(langCode = "", page = 1) {
  return tmdbFetch("/discover/movie", {
    ...(langCode ? { with_original_language: langCode } : {}),
    sort_by: "vote_average.desc",
    "vote_count.gte": 200,
    include_adult: false,
    page,
  });
}
