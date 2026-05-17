// src/services/aiRecommender.js
// Full AI Recommendation Engine
// Hybrid: Content-Based (40%) + User Vector (40%) + Popularity (10%) + Recency (10%)

// ── Feedback weights ──────────────────────────────────────────────────────────
export const FEEDBACK = {
  LIKED:    { label: "I Liked It", emoji: "❤️", weight: 5  },
  GOOD:     { label: "Good",       emoji: "👍", weight: 3  },
  DISLIKED: { label: "Disliked",   emoji: "👎", weight: -5 },
  WATCHED:  { label: "Watched",    emoji: "👁",  weight: 1  },
};

// ── TMDB Genre IDs (all known) ────────────────────────────────────────────────
const GENRE_IDS = [
  28,12,16,35,80,99,18,10751,14,36,27,10402,9648,10749,878,10770,53,10752,37
];

// ── localStorage ──────────────────────────────────────────────────────────────
const STORAGE_KEY = "watchlens_ai_v2";

export function loadProfile() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (raw) return JSON.parse(raw);
  } catch {}
  return { history: [], feedback: {}, onboarded: false, coldStartGenres: [], coldStartLangs: [] };
}

export function saveProfile(profile) {
  try { localStorage.setItem(STORAGE_KEY, JSON.stringify(profile)); } catch {}
}

// ── Profile mutations ─────────────────────────────────────────────────────────
export function recordWatch(profile, movie) {
  if (profile.history.find((h) => h.id === movie.id)) return profile;
  return {
    ...profile,
    history: [
      {
        id: movie.id,
        title: movie.title,
        genre_ids: movie.genre_ids || [],
        original_language: movie.original_language,
        popularity: movie.popularity || 0,
        vote_average: movie.vote_average || 0,
        release_date: movie.release_date || "",
        overview: movie.overview || "",
        watchedAt: Date.now(),
      },
      ...profile.history,
    ],
  };
}

export function recordFeedback(profile, movie, feedbackKey) {
  const updated = recordWatch(profile, movie);
  return { ...updated, feedback: { ...updated.feedback, [movie.id]: feedbackKey } };
}

export function completeColdStart(profile, genres, langs) {
  return { ...profile, onboarded: true, coldStartGenres: genres, coldStartLangs: langs };
}

// ── Feature vector ────────────────────────────────────────────────────────────
// Dimensions: 19 genre bits + 6 lang bits + popularity_norm + rating_norm + recency_norm
const LANG_CODES = ["hi","te","ta","ml","kn","en"];

function movieVector(movie) {
  const genreVec = GENRE_IDS.map((gid) => (movie.genre_ids || []).includes(gid) ? 1 : 0);
  const langVec  = LANG_CODES.map((l) => movie.original_language === l ? 1 : 0);
  const popNorm  = Math.min((movie.popularity || 0) / 500, 1);
  const rateNorm = (movie.vote_average || 0) / 10;
  const year     = parseInt(movie.release_date?.slice(0,4)) || 2000;
  const recency  = Math.min((year - 2000) / 25, 1);
  return [...genreVec, ...langVec, popNorm, rateNorm, recency];
}

function cosineSimilarity(a, b) {
  let dot = 0, magA = 0, magB = 0;
  for (let i = 0; i < a.length; i++) {
    dot += a[i] * b[i];
    magA += a[i] * a[i];
    magB += b[i] * b[i];
  }
  return (magA === 0 || magB === 0) ? 0 : dot / (Math.sqrt(magA) * Math.sqrt(magB));
}

// ── Build user preference vector ──────────────────────────────────────────────
export function buildUserVector(profile) {
  const dim = GENRE_IDS.length + LANG_CODES.length + 3;
  const vec = new Array(dim).fill(0);
  let totalWeight = 0;

  // Cold start seed
  if (profile.coldStartGenres?.length) {
    const coldVec = movieVector({ genre_ids: profile.coldStartGenres, original_language: profile.coldStartLangs?.[0] || "hi", popularity: 200, vote_average: 7, release_date: "2020" });
    coldVec.forEach((v, i) => { vec[i] += v * 2; });
    totalWeight += 2;
  }

  profile.history.forEach((movie) => {
    const fbKey  = profile.feedback[movie.id] || "WATCHED";
    const weight = FEEDBACK[fbKey]?.weight ?? 1;
    if (weight === 0) return;
    const mv = movieVector(movie);
    mv.forEach((v, i) => { vec[i] += v * weight; });
    totalWeight += Math.abs(weight);
  });

  if (totalWeight === 0) return null;
  return vec.map((v) => v / totalWeight);
}

// ── Main recommendation engine ────────────────────────────────────────────────
export function getRecommendations(profile, allMovies, limit = 40) {
  const hasHistory = profile.history.length > 0 || profile.coldStartGenres?.length > 0;
  if (!hasHistory) return [];

  const userVec     = buildUserVector(profile);
  const watchedIds  = new Set(profile.history.map((h) => h.id));
  const dislikedIds = new Set(
    Object.entries(profile.feedback)
      .filter(([, v]) => v === "DISLIKED")
      .map(([k]) => parseInt(k))
  );

  const likedMovies = profile.history.filter((h) => {
    const fb = profile.feedback[h.id];
    return fb === "LIKED" || fb === "GOOD";
  });

  const maxPop = Math.max(...allMovies.map((m) => m.popularity || 0), 1);

  const scored = allMovies
    .filter((m) => !watchedIds.has(m.id) && !dislikedIds.has(m.id))
    .map((m) => {
      const mv = movieVector(m);

      // 1. Content similarity to liked movies
      let contentSim = 0;
      if (likedMovies.length) {
        const sims = likedMovies.map((lm) => cosineSimilarity(movieVector(lm), mv));
        contentSim = sims.reduce((a, b) => a + b, 0) / sims.length;
      }

      // 2. User preference vector similarity
      const userSim = userVec ? cosineSimilarity(userVec, mv) : 0;

      // 3. Popularity score
      const popScore = (m.popularity || 0) / maxPop;

      // 4. Recency score
      const year = parseInt(m.release_date?.slice(0,4)) || 2000;
      const recencyScore = Math.min((year - 2000) / 25, 1);

      // Hybrid formula from spec
      const finalScore =
        0.40 * contentSim +
        0.40 * userSim   +
        0.10 * popScore  +
        0.10 * recencyScore;

      return { ...m, _aiScore: finalScore, _contentSim: contentSim, _userSim: userSim };
    })
    .sort((a, b) => b._aiScore - a._aiScore)
    .slice(0, limit);

  return scored;
}

// ── Similar movies ────────────────────────────────────────────────────────────
export function getSimilarMovies(movie, allMovies, limit = 10) {
  const mv = movieVector(movie);
  return allMovies
    .filter((m) => m.id !== movie.id)
    .map((m) => ({ ...m, _sim: cosineSimilarity(mv, movieVector(m)) }))
    .sort((a, b) => b._sim - a._sim)
    .slice(0, limit);
}

// ── Natural language search intent parser ─────────────────────────────────────
const GENRE_KEYWORDS = {
  28:    ["action","fight","battle","war","combat","explosive","thriller action"],
  12:    ["adventure","journey","quest","explore","explore"],
  35:    ["comedy","funny","laugh","humor","comic","hilarious","fun"],
  18:    ["drama","emotional","serious","deep","story","moving"],
  27:    ["horror","scary","fear","ghost","terror","haunted","monster"],
  878:   ["sci-fi","science fiction","space","futuristic","robot","alien","interstellar"],
  10749:["romance","love","romantic","relationship","couple"],
  53:    ["thriller","suspense","mystery","twist","mind-bending","psychological"],
  80:    ["crime","criminal","detective","murder","heist","gangster"],
  14:    ["fantasy","magic","wizard","dragon","mythical","supernatural"],
  16:    ["animation","animated","cartoon","anime"],
  99:    ["documentary","real","true story","based on"],
  9648:  ["mystery","detective","whodunit","investigation","puzzle"],
};

export function parseNLQuery(query) {
  const q = query.toLowerCase();
  const matched = [];

  Object.entries(GENRE_KEYWORDS).forEach(([gid, keywords]) => {
    if (keywords.some((kw) => q.includes(kw))) matched.push(parseInt(gid));
  });

  // Extract "like X" or "similar to X"
  const likeMatch = q.match(/(?:like|similar to|as good as)\s+["']?([a-z0-9 ]+)["']?/i);
  const refTitle  = likeMatch?.[1]?.trim() || null;

  // Language hints
  const langHints = [];
  if (q.includes("hindi") || q.includes("bollywood")) langHints.push("hi");
  if (q.includes("telugu") || q.includes("tollywood")) langHints.push("te");
  if (q.includes("tamil") || q.includes("kollywood"))  langHints.push("ta");
  if (q.includes("malayalam"))                          langHints.push("ml");
  if (q.includes("kannada"))                            langHints.push("kn");
  if (q.includes("english"))                            langHints.push("en");

  return { genres: matched, refTitle, langs: langHints };
}

export function nlSearch(query, allMovies, genres) {
  const intent = parseNLQuery(query);
  const q = query.toLowerCase();

  // Score each movie against intent
  return allMovies
    .map((m) => {
      let score = 0;

      // Genre match
      const genreOverlap = (m.genre_ids || []).filter((id) => intent.genres.includes(id)).length;
      score += genreOverlap * 2;

      // Language match
      if (intent.langs.length && intent.langs.includes(m.original_language)) score += 2;

      // Title/overview text match
      const title    = m.title?.toLowerCase() || "";
      const overview = m.overview?.toLowerCase() || "";
      if (title.includes(q) || overview.includes(q)) score += 5;

      // Ref title similarity
      if (intent.refTitle) {
        if (title.includes(intent.refTitle) || overview.includes(intent.refTitle)) score += 3;
      }

      // Popularity boost
      score += Math.min((m.popularity || 0) / 200, 1);

      return { ...m, _nlScore: score };
    })
    .filter((m) => m._nlScore > 0)
    .sort((a, b) => b._nlScore - a._nlScore)
    .slice(0, 30);
}

// ── Explanation engine ────────────────────────────────────────────────────────
export function explainRecommendation(movie, profile, genres) {
  const likedMovies = profile.history.filter((h) => {
    const fb = profile.feedback[h.id];
    return fb === "LIKED" || fb === "GOOD";
  });

  // Best matching liked movie by genre overlap
  let bestMatch = null, bestOverlap = 0;
  likedMovies.forEach((lm) => {
    const overlap = (lm.genre_ids || []).filter((gid) =>
      (movie.genre_ids || []).includes(gid)
    ).length;
    if (overlap > bestOverlap) { bestOverlap = overlap; bestMatch = lm; }
  });

  const genreNames = (movie.genre_ids || []).slice(0,2)
    .map((id) => genres.find((g) => g.id === id)?.name).filter(Boolean);

  if (bestMatch && bestOverlap >= 2) {
    const verb = profile.feedback[bestMatch.id] === "LIKED" ? "loved" : "enjoyed";
    return `Since you ${verb} "${bestMatch.title}", you may enjoy this ${genreNames.join(" & ")} film.`;
  }

  if (bestMatch && bestOverlap === 1) {
    return `Based on your interest in "${bestMatch.title}" and similar films.`;
  }

  const topGenres = getTopGenres(profile, genres).slice(0,2);
  if (topGenres.length >= 2) {
    return `You often enjoy ${topGenres.join(" & ")} movies — this fits your taste.`;
  }

  if (profile.history.length >= 3) {
    return `Recommended based on your overall watch history.`;
  }

  return `Popular pick that matches your preferences.`;
}

// ── Helper: top genres ────────────────────────────────────────────────────────
export function getTopGenres(profile, genres) {
  const counts = {};

  // Cold start seed
  (profile.coldStartGenres || []).forEach((gid) => {
    counts[gid] = (counts[gid] || 0) + 3;
  });

  profile.history.forEach((m) => {
    const fb     = profile.feedback[m.id];
    const weight = FEEDBACK[fb || "WATCHED"]?.weight ?? 1;
    if (weight <= 0) return;
    (m.genre_ids || []).forEach((gid) => {
      counts[gid] = (counts[gid] || 0) + weight;
    });
  });

  return Object.entries(counts)
    .sort((a, b) => b[1] - a[1])
    .slice(0, 5)
    .map(([id]) => genres.find((g) => g.id === parseInt(id))?.name)
    .filter(Boolean);
}

// ── Insight summary ───────────────────────────────────────────────────────────
export function getInsightSummary(profile, genres) {
  const total    = profile.history.length;
  const liked    = Object.values(profile.feedback).filter((v) => v === "LIKED").length;
  const good     = Object.values(profile.feedback).filter((v) => v === "GOOD").length;
  const disliked = Object.values(profile.feedback).filter((v) => v === "DISLIKED").length;
  const topGenres = getTopGenres(profile, genres);

  const langCounts = {};
  profile.history.forEach((m) => {
    langCounts[m.original_language] = (langCounts[m.original_language] || 0) + 1;
  });
  const topLang = Object.entries(langCounts).sort((a, b) => b[1] - a[1])[0]?.[0];

  const dislikedGenres = [];
  profile.history.forEach((m) => {
    if (profile.feedback[m.id] === "DISLIKED") {
      (m.genre_ids || []).forEach((gid) => {
        const name = genres.find((g) => g.id === gid)?.name;
        if (name && !dislikedGenres.includes(name)) dislikedGenres.push(name);
      });
    }
  });

  return { total, liked, good, disliked, topGenres, topLang, dislikedGenres };
}
