// src/hooks/useAI.js
import { useState, useEffect, useCallback, useMemo } from "react";
import {
  loadProfile, saveProfile,
  recordWatch, recordFeedback, completeColdStart,
  getRecommendations, getSimilarMovies,
  explainRecommendation, getInsightSummary, getTopGenres,
  nlSearch,
} from "../services/aiRecommender";

export function useAI(allMovies, genres) {
  const [profile, setProfile] = useState(() => loadProfile());

  // Persist on every change
  useEffect(() => { saveProfile(profile); }, [profile]);

  const markWatched = useCallback((movie) => {
    setProfile((p) => recordWatch(p, movie));
  }, []);

  const giveFeedback = useCallback((movie, feedbackKey) => {
    setProfile((p) => recordFeedback(p, movie, feedbackKey));
  }, []);

  const finishColdStart = useCallback((genres, langs) => {
    setProfile((p) => completeColdStart(p, genres, langs));
  }, []);

  const clearHistory = useCallback(() => {
    setProfile({ history: [], feedback: {}, onboarded: false, coldStartGenres: [], coldStartLangs: [] });
  }, []);

  // Recompute recommendations whenever profile or movies change
  const recommendations = useMemo(
    () => getRecommendations(profile, allMovies, 40),
    [profile, allMovies]
  );

  const getSimilar = useCallback(
    (movie) => getSimilarMovies(movie, allMovies, 8),
    [allMovies]
  );

  const doNLSearch = useCallback(
    (query) => nlSearch(query, allMovies, genres),
    [allMovies, genres]
  );

  const explain = useCallback(
    (movie) => explainRecommendation(movie, profile, genres),
    [profile, genres]
  );

  const insights  = useMemo(() => getInsightSummary(profile, genres), [profile, genres]);
  const topGenres = useMemo(() => getTopGenres(profile, genres),      [profile, genres]);

  const getFeedback = useCallback((movieId) => profile.feedback[movieId] || null, [profile]);
  const isWatched   = useCallback((movieId) => profile.history.some((h) => h.id === movieId), [profile]);

  return {
    profile,
    recommendations,
    markWatched,
    giveFeedback,
    finishColdStart,
    clearHistory,
    getSimilar,
    doNLSearch,
    explain,
    insights,
    topGenres,
    getFeedback,
    isWatched,
    needsColdStart: !profile.onboarded && profile.history.length === 0,
  };
}
