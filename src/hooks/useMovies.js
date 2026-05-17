// src/hooks/useMovies.js
import { useState, useEffect, useCallback, useRef } from "react";
import {
  fetchMoviesByLanguage,
  fetchTrending,
  fetchNowPlaying,
  fetchUpcoming,
  fetchTopRated,
  searchMovies,
  fetchByGenre,
  fetchGenres,
  LANGUAGES,
} from "../services/tmdb";

const LANG_CODES = Object.keys(LANGUAGES);

// Pages fetched immediately on load (fast, ~400 movies shown in 2-3s)
const INITIAL_PAGES = 2;
// Pages fetched silently in background after initial load (total per language)
const BACKGROUND_PAGES = 15;
// Delay between background page fetches to stay under TMDB rate limit (ms)
const BG_FETCH_DELAY = 300;

function mergeUnique(existing, incoming) {
  const ids = new Set(existing.map((m) => m.id));
  return [...existing, ...incoming.filter((m) => !ids.has(m.id))];
}

function wait(ms) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

export function useMovies() {
  const [movies, setMovies]         = useState([]);
  const [genres, setGenres]         = useState([]);
  const [trending, setTrending]     = useState([]);
  const [nowPlaying, setNowPlaying] = useState([]);
  const [upcoming, setUpcoming]     = useState([]);
  const [loading, setLoading]       = useState(true);
  const [error, setError]           = useState(null);
  const [tokenMissing, setTokenMissing] = useState(false);

  const [bgStatus, setBgStatus] = useState(null); // null | "fetching" | "done"
  const [bgCount, setBgCount]   = useState(0);

  const bgCancelRef = useRef(false);

  const startBackgroundFetch = useCallback(async (initialMovies) => {
    bgCancelRef.current = false;
    setBgStatus("fetching");
    setBgCount(0);

    let accumulated = [...initialMovies];

    for (let page = INITIAL_PAGES + 1; page <= BACKGROUND_PAGES; page++) {
      if (bgCancelRef.current) break;

      try {
        const pageResults = await Promise.all(
          LANG_CODES.map((code) =>
            fetchMoviesByLanguage(code, page)
              .then((d) => d.results || [])
              .catch(() => [])
          )
        );

        if (bgCancelRef.current) break;

        const newMovies = pageResults.flat();
        const merged = mergeUnique(accumulated, newMovies);
        const added = merged.length - accumulated.length;
        accumulated = merged;

        if (added > 0) {
          const sorted = [...accumulated].sort((a, b) => b.popularity - a.popularity);
          setMovies(sorted);
          setBgCount((prev) => prev + added);
        }

        await wait(BG_FETCH_DELAY);
      } catch {
        await wait(BG_FETCH_DELAY);
      }
    }

    if (!bgCancelRef.current) {
      setBgStatus("done");
      setTimeout(() => setBgStatus(null), 3000);
    }
  }, []);

  const load = useCallback(async () => {
    bgCancelRef.current = true;
    setBgStatus(null);
    setBgCount(0);

    setLoading(true);
    setError(null);
    setMovies([]);

    try {
      const genreData = await fetchGenres();
      setGenres(genreData.genres || []);

      const [trendData, npData, upData] = await Promise.all([
        fetchTrending(),
        fetchNowPlaying(),
        fetchUpcoming(),
      ]);
      setTrending(trendData.results || []);
      setNowPlaying(npData.results || []);
      setUpcoming(upData.results || []);

      const langResults = await Promise.all(
        LANG_CODES.map((code) =>
          Promise.all(
            Array.from({ length: INITIAL_PAGES }, (_, i) =>
              fetchMoviesByLanguage(code, i + 1)
            )
          ).then((pages) => pages.flatMap((p) => p.results || []))
        )
      );

      const [tr1, tr2] = await Promise.all([
        fetchTopRated("", 1),
        fetchTopRated("", 2),
      ]);
      const topRatedPerLang = await Promise.all(
        LANG_CODES.map((code) =>
          fetchTopRated(code, 1).then((d) => d.results || []).catch(() => [])
        )
      );

      let all = [...(tr1.results || []), ...(tr2.results || [])];
      langResults.forEach((r) => { all = mergeUnique(all, r); });
      topRatedPerLang.forEach((r) => { all = mergeUnique(all, r); });
      all = mergeUnique(all, trendData.results || []);
      all.sort((a, b) => b.popularity - a.popularity);

      setMovies(all);
      setLoading(false);

      // Kick off silent background fetch
      startBackgroundFetch(all);

    } catch (err) {
      if (err.message === "TMDB_TOKEN_MISSING") {
        setTokenMissing(true);
      } else {
        setError(err.message);
      }
      setLoading(false);
    }
  }, [startBackgroundFetch]);

  useEffect(() => {
    load();
    return () => { bgCancelRef.current = true; };
  }, [load]);

  const search = useCallback(async (query, langCode) => {
    if (!query.trim()) return null;
    try {
      const data = await searchMovies(query, langCode);
      return data.results || [];
    } catch {
      return [];
    }
  }, []);

  const loadMore = useCallback(async (langCode, page) => {
    try {
      const data = await fetchMoviesByLanguage(langCode, page);
      const results = data.results || [];
      setMovies((prev) => mergeUnique(prev, results));
      return results.length;
    } catch {
      return 0;
    }
  }, []);

  const filterByGenre = useCallback(async (genreId, langCode) => {
    try {
      const data = await fetchByGenre(genreId, langCode);
      return data.results || [];
    } catch {
      return [];
    }
  }, []);

  return {
    movies,
    genres,
    trending,
    nowPlaying,
    upcoming,
    loading,
    error,
    tokenMissing,
    reload: load,
    search,
    loadMore,
    filterByGenre,
    bgStatus,
    bgCount,
  };
}

export function useMovieDetails(movieId) {
  const [detail, setDetail]   = useState(null);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    if (!movieId) return;
    let cancelled = false;
    setLoading(true);
    import("../services/tmdb").then(({ fetchMovieDetails }) =>
      fetchMovieDetails(movieId)
        .then((d) => { if (!cancelled) setDetail(d); })
        .catch(() => {})
        .finally(() => { if (!cancelled) setLoading(false); })
    );
    return () => { cancelled = true; };
  }, [movieId]);

  return { detail, loading };
}
