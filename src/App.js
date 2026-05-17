// src/App.js
import React, { useState, useMemo, useCallback, useEffect } from "react";
import { useMovies, useMovieDetails } from "./hooks/useMovies";
import { useAI } from "./hooks/useAI";
import { FEEDBACK } from "./services/aiRecommender";
import { POSTER_URL, BACKDROP_URL, LANGUAGES, OTT_PLATFORMS, getFallbackLinks } from "./services/tmdb";
import "./App.css";

const LANG_OPTIONS = [{ code: "", label: "All Languages" }, ...Object.values(LANGUAGES)];
const SORT_OPTIONS = [
  { value: "popularity",   label: "Most Popular" },
  { value: "release_date", label: "Newest First" },
  { value: "vote_average", label: "Top Rated" },
  { value: "title",        label: "A – Z" },
];
const MOOD_MAP = {
  "Action":"🔥 Thrilling","Comedy":"😂 Fun","Drama":"😢 Emotional",
  "Romance":"💕 Romantic","Thriller":"😰 Suspense","Horror":"👻 Scary",
  "Family":"👨‍👩‍👧 Family","Animation":"✨ Animated","Crime":"🔍 Mystery",
  "Biography":"📖 Inspiring","History":"🏛️ Epic","Fantasy":"🧙 Fantasy",
  "Sci-Fi":"🚀 Sci-Fi","Adventure":"🗺️ Adventure","Music":"🎵 Musical",
};

// ─────────────────────────────────────────────────────────────────────────────
// Token Setup Screen
// ─────────────────────────────────────────────────────────────────────────────
function TokenSetup() {
  return (
    <div className="token-screen">
      <div className="token-card">
        <div className="token-logo">🎬</div>
        <h1>WatchLens Setup</h1>
        <p className="token-subtitle">Connect to live movie data in 3 easy steps</p>
        <div className="steps">
          <div className="step"><span className="step-num">1</span><div><strong>Create a free TMDB account</strong><a href="https://www.themoviedb.org/signup" target="_blank" rel="noreferrer">themoviedb.org/signup →</a></div></div>
          <div className="step"><span className="step-num">2</span><div><strong>Get your API token</strong><span>Settings → API → Create → Developer → Copy "API Read Access Token"</span></div></div>
          <div className="step"><span className="step-num">3</span><div><strong>Add it to your project</strong><code>Rename <b>.env.example</b> → <b>.env</b><br />Paste your token after <b>REACT_APP_TMDB_TOKEN=</b></code></div></div>
        </div>
        <div className="token-note">After saving <code>.env</code>, restart with <code>npm start</code></div>
      </div>
    </div>
  );
}

// ─────────────────────────────────────────────────────────────────────────────
// Cold Start Onboarding
// ─────────────────────────────────────────────────────────────────────────────
function ColdStart({ genres, onComplete }) {
  const [step, setStep]         = useState(1); // 1=genres 2=langs
  const [selGenres, setSelGenres] = useState([]);
  const [selLangs, setSelLangs]   = useState([]);
  const langOpts = Object.values(LANGUAGES);

  function toggleGenre(id) {
    setSelGenres((p) => p.includes(id) ? p.filter((x) => x !== id) : [...p, id]);
  }
  function toggleLang(code) {
    setSelLangs((p) => p.includes(code) ? p.filter((x) => x !== code) : [...p, code]);
  }

  return (
    <div className="cold-start-overlay">
      <div className="cold-start-card">
        <div className="cold-logo">🤖</div>
        <h2>Let's personalise WatchLens</h2>
        <p className="cold-sub">Answer 2 quick questions so our AI can start recommending right away</p>

        {step === 1 && (
          <>
            <h3>What genres do you enjoy?</h3>
            <div className="chip-row">
              {genres.slice(0,14).map((g) => (
                <button key={g.id}
                  className={`chip ${selGenres.includes(g.id) ? "active" : ""}`}
                  onClick={() => toggleGenre(g.id)}>
                  {MOOD_MAP[g.name] || g.name}
                </button>
              ))}
            </div>
            <button className="cold-next"
              disabled={selGenres.length === 0}
              onClick={() => setStep(2)}>
              Next →
            </button>
          </>
        )}

        {step === 2 && (
          <>
            <h3>Which languages do you prefer?</h3>
            <div className="chip-row">
              {langOpts.map((l) => (
                <button key={l.code}
                  className={`chip ${selLangs.includes(l.code) ? "active" : ""}`}
                  onClick={() => toggleLang(l.code)}>
                  {l.label}
                </button>
              ))}
            </div>
            <div className="cold-actions">
              <button className="cold-back" onClick={() => setStep(1)}>← Back</button>
              <button className="cold-next"
                onClick={() => onComplete(selGenres, selLangs)}>
                Start Watching 🎬
              </button>
            </div>
          </>
        )}
      </div>
    </div>
  );
}

// ─────────────────────────────────────────────────────────────────────────────
// Stars
// ─────────────────────────────────────────────────────────────────────────────
function Stars({ rating }) {
  const filled = Math.round((rating / 10) * 5);
  return (
    <span className="stars" title={`${rating?.toFixed(1)}/10`}>
      {[1,2,3,4,5].map((i) => (
        <span key={i} className={i <= filled ? "star filled" : "star"}>★</span>
      ))}
      <span className="rating-num">{rating?.toFixed(1)}</span>
    </span>
  );
}

function LangBadge({ code }) {
  const lang = LANGUAGES[code];
  if (!lang) return null;
  return <span className={`lang-badge lang-${code}`}>{lang.label}</span>;
}

// ─────────────────────────────────────────────────────────────────────────────
// Feedback Buttons — shown on card + modal
// ─────────────────────────────────────────────────────────────────────────────
function FeedbackButtons({ movieId, getFeedback, onFeedback, onWatch, isWatched, compact }) {
  const current = getFeedback(movieId);
  const watched = isWatched(movieId);
  return (
    <div className={`feedback-row ${compact ? "compact" : ""}`} onClick={(e) => e.stopPropagation()}>
      {!watched && (
        <button className="fb-btn watch-btn" title="Mark as Watched" onClick={onWatch}>👁</button>
      )}
      {watched && <span className="fb-watched-tag">👁 Watched</span>}
      {Object.entries(FEEDBACK).filter(([k]) => k !== "WATCHED").map(([key, fb]) => (
        <button key={key}
          className={`fb-btn ${current === key ? "fb-active" : ""}`}
          title={fb.label}
          onClick={() => onFeedback(key)}>
          {fb.emoji}
        </button>
      ))}
    </div>
  );
}

// ─────────────────────────────────────────────────────────────────────────────
// Movie Card
// ─────────────────────────────────────────────────────────────────────────────
function MovieCard({ movie, genres, matchScore, aiScore, aiExplain, onClick, onFeedback, onWatch, getFeedback, isWatched }) {
  const poster     = POSTER_URL(movie.poster_path);
  const genreNames = (movie.genre_ids || []).slice(0,2)
    .map((id) => genres.find((g) => g.id === id)?.name).filter(Boolean);
  const year = movie.release_date?.slice(0,4);

  return (
    <div className={`movie-card ${isWatched(movie.id) ? "card-watched" : ""}`} onClick={() => onClick(movie)}>
      <div className="card-poster">
        {poster
          ? <img src={poster} alt={movie.title} loading="lazy" />
          : <div className="no-poster">🎬</div>}
        {aiScore != null && (
          <div className="match-badge ai-badge">🤖 {Math.round(aiScore * 100)}%</div>
        )}
        {matchScore != null && matchScore >= 60 && aiScore == null && (
          <div className="match-badge">✦ {matchScore}%</div>
        )}
        {isWatched(movie.id) && <div className="watched-badge">✓ Watched</div>}
        <div className="card-overlay"><Stars rating={movie.vote_average} /></div>
      </div>
      <div className="card-body">
        <h3 className="card-title">{movie.title}</h3>
        {movie.original_title !== movie.title && (
          <p className="card-original">{movie.original_title}</p>
        )}
        <div className="card-meta">
          {year && <span className="year">{year}</span>}
          <LangBadge code={movie.original_language} />
        </div>
        <div className="card-genres">
          {genreNames.map((g) => <span key={g} className="genre-tag">{g}</span>)}
        </div>
        {aiExplain && <p className="ai-explain">{aiExplain}</p>}
        <FeedbackButtons
          movieId={movie.id}
          getFeedback={getFeedback}
          isWatched={isWatched}
          onFeedback={(key) => onFeedback(movie, key)}
          onWatch={() => onWatch(movie)}
          compact
        />
      </div>
    </div>
  );
}

// ─────────────────────────────────────────────────────────────────────────────
// OTT Watch Now
// ─────────────────────────────────────────────────────────────────────────────
function WatchNow({ detail, title }) {
  const providers = detail?.["watch/providers"]?.results?.IN;
  const seen = new Set();
  const allProviders = [...(providers?.flatrate||[]), ...(providers?.rent||[]), ...(providers?.buy||[])]
    .filter((p) => { if(seen.has(p.provider_id)) return false; seen.add(p.provider_id); return true; });
  const known = allProviders.map((p) => {
    const cfg = OTT_PLATFORMS[p.provider_id];
    return cfg ? { ...cfg, url: cfg.url(title), providerLogo: p.logo_path } : null;
  }).filter(Boolean);
  const links     = known.length > 0 ? known : getFallbackLinks(title);
  const isFallback = known.length === 0;
  return (
    <div className="watch-now">
      <h4>{isFallback ? "🔍 Search on OTT Platforms" : "▶ Watch Now"}</h4>
      {isFallback && <p className="watch-note">Provider data unavailable — click to search directly</p>}
      <div className="ott-grid">
        {links.map((p) => (
          <a key={p.name} href={p.url} target="_blank" rel="noreferrer"
            className="ott-btn" style={{ "--ott-color": p.color }}>
            {p.providerLogo
              ? <img src={`https://image.tmdb.org/t/p/w45${p.providerLogo}`} alt={p.name} className="ott-logo-img" />
              : <span className="ott-logo-emoji">{p.logo}</span>}
            <span>{p.name}</span>
          </a>
        ))}
      </div>
    </div>
  );
}

// ─────────────────────────────────────────────────────────────────────────────
// Movie Modal
// ─────────────────────────────────────────────────────────────────────────────
function MovieModal({ movie, genres, onClose, onFeedback, onWatch, getFeedback, isWatched, getSimilar, onMovieClick }) {
  const { detail, loading } = useMovieDetails(movie?.id);
  const backdrop = BACKDROP_URL(movie?.backdrop_path);
  const similar  = useMemo(() => getSimilar(movie), [movie, getSimilar]);

  useEffect(() => {
    const h = (e) => e.key === "Escape" && onClose();
    document.addEventListener("keydown", h);
    return () => document.removeEventListener("keydown", h);
  }, [onClose]);

  if (!movie) return null;

  const genreNames = (detail?.genres || movie.genre_ids?.map((id) => ({ id, name: genres.find((g) => g.id === id)?.name })) || [])
    .map((g) => g.name).filter(Boolean);
  const cast    = detail?.credits?.cast?.slice(0,8) || [];
  const trailer = detail?.videos?.results?.find((v) => v.type === "Trailer" && v.site === "YouTube");

  return (
    <div className="modal-overlay" onClick={onClose}>
      <div className="modal" onClick={(e) => e.stopPropagation()}>
        <button className="modal-close" onClick={onClose}>✕</button>

        {backdrop && (
          <div className="modal-backdrop">
            <img src={backdrop} alt="" />
            <div className="modal-backdrop-fade" />
          </div>
        )}

        <div className="modal-content">
          <div className="modal-poster-col">
            {POSTER_URL(movie.poster_path)
              ? <img className="modal-poster" src={POSTER_URL(movie.poster_path,"w342")} alt={movie.title} />
              : <div className="modal-poster no-poster">🎬</div>}

            {trailer && (
              <a className="trailer-btn"
                href={`https://www.youtube.com/watch?v=${trailer.key}`}
                target="_blank" rel="noreferrer">▶ Watch Trailer</a>
            )}

            {/* AI Feedback */}
            <div className="modal-feedback">
              <p className="modal-feedback-label">Rate this movie</p>
              <FeedbackButtons
                movieId={movie.id}
                getFeedback={getFeedback}
                isWatched={isWatched}
                onFeedback={(key) => onFeedback(movie, key)}
                onWatch={() => onWatch(movie)}
              />
            </div>
          </div>

          <div className="modal-info">
            <h2>{movie.title}</h2>
            {movie.original_title !== movie.title && (
              <p className="modal-original">{movie.original_title}</p>
            )}
            <div className="modal-meta-row">
              {movie.release_date && <span>{movie.release_date.slice(0,4)}</span>}
              {detail?.runtime && <span>{detail.runtime} min</span>}
              <LangBadge code={movie.original_language} />
              <Stars rating={movie.vote_average} />
            </div>
            <div className="modal-genres">
              {genreNames.map((g) => <span key={g} className="genre-tag">{MOOD_MAP[g] || g}</span>)}
            </div>
            {movie.overview && <p className="modal-overview">{movie.overview}</p>}
            {!loading && <WatchNow detail={detail} title={movie.title} />}
            {loading && <p className="loading-sm">Loading details…</p>}

            {cast.length > 0 && (
              <div className="modal-cast">
                <h4>Cast</h4>
                <div className="cast-list">
                  {cast.map((c) => (
                    <div key={c.id} className="cast-item">
                      {c.profile_path
                        ? <img src={POSTER_URL(c.profile_path,"w92")} alt={c.name} />
                        : <div className="cast-placeholder">👤</div>}
                      <span>{c.name}</span>
                    </div>
                  ))}
                </div>
              </div>
            )}

            {/* AI Similar movies */}
            {similar.length > 0 && (
              <div className="modal-similar">
                <h4>🤖 AI Similar Movies</h4>
                <div className="similar-list">
                  {similar.map((m) => (
                    <span key={m.id} className="similar-tag"
                      onClick={(e) => { e.stopPropagation(); onMovieClick(m); }}>
                      {m.title}
                    </span>
                  ))}
                </div>
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}

// ─────────────────────────────────────────────────────────────────────────────
// Preferences Panel (For You tab)
// ─────────────────────────────────────────────────────────────────────────────
function PreferencesPanel({ genres, prefs, setPrefs }) {
  const langOpts  = Object.values(LANGUAGES);
  const genreOpts = genres.slice(0,14);
  function toggle(key, val) {
    setPrefs((p) => {
      const arr = p[key] || [];
      return { ...p, [key]: arr.includes(val) ? arr.filter((x) => x !== val) : [...arr, val] };
    });
  }
  return (
    <div className="prefs-panel">
      <h2>Your Taste Profile</h2>
      <p className="prefs-sub">Select preferences — we'll rank movies just for you</p>
      <section>
        <h3>Languages</h3>
        <div className="chip-row">
          {langOpts.map((l) => (
            <button key={l.code} className={`chip ${prefs.languages?.includes(l.code) ? "active" : ""}`}
              onClick={() => toggle("languages", l.code)}>{l.label}</button>
          ))}
        </div>
      </section>
      <section>
        <h3>Genres</h3>
        <div className="chip-row">
          {genreOpts.map((g) => (
            <button key={g.id} className={`chip ${prefs.genres?.includes(g.id) ? "active" : ""}`}
              onClick={() => toggle("genres", g.id)}>{MOOD_MAP[g.name] || g.name}</button>
          ))}
        </div>
      </section>
      <section>
        <h3>Minimum Rating</h3>
        <div className="rating-slider-row">
          <input type="range" min="0" max="9" step="0.5"
            value={prefs.minRating || 0}
            onChange={(e) => setPrefs((p) => ({ ...p, minRating: parseFloat(e.target.value) }))} />
          <span>{prefs.minRating ? `${prefs.minRating}+ ★` : "Any"}</span>
        </div>
      </section>
    </div>
  );
}

// ─────────────────────────────────────────────────────────────────────────────
// AI Picks Tab
// ─────────────────────────────────────────────────────────────────────────────
function AIPicksTab({ recommendations, insights, topGenres, genres, onMovieClick,
  onFeedback, onWatch, getFeedback, isWatched, explain, onClear, doNLSearch, allMovies }) {

  const [nlQuery, setNlQuery]       = useState("");
  const [nlResults, setNlResults]   = useState(null);
  const [nlLoading, setNlLoading]   = useState(false);

  function handleNLSearch(e) {
    e.preventDefault();
    if (!nlQuery.trim()) return;
    setNlLoading(true);
    setTimeout(() => {
      const results = doNLSearch(nlQuery);
      setNlResults(results);
      setNlLoading(false);
    }, 300);
  }

  const hasHistory = insights.total > 0;

  return (
    <div className="ai-tab">

      {/* Insights header */}
      <div className="ai-insights">
        <div className="insight-card">
          <span className="insight-num">{insights.total}</span>
          <span className="insight-label">Watched</span>
        </div>
        <div className="insight-card">
          <span className="insight-num">{insights.liked}</span>
          <span className="insight-label">❤️ Liked</span>
        </div>
        <div className="insight-card">
          <span className="insight-num">{insights.good}</span>
          <span className="insight-label">👍 Good</span>
        </div>
        <div className="insight-card">
          <span className="insight-num">{insights.disliked}</span>
          <span className="insight-label">👎 Disliked</span>
        </div>
        <div className="insight-card wide">
          <span className="insight-label">Top Genres You Love</span>
          <span className="insight-genres">
            {topGenres.length ? topGenres.join(" · ") : "—"}
          </span>
        </div>
        {insights.dislikedGenres?.length > 0 && (
          <div className="insight-card wide dislike-card">
            <span className="insight-label">Genres You Dislike</span>
            <span className="insight-genres muted">{insights.dislikedGenres.join(" · ")}</span>
          </div>
        )}
      </div>

      {/* NL Search */}
      <div className="nl-search-section">
        <h3>🔍 Natural Language Search</h3>
        <p className="nl-hint">Try: "sci-fi movies like Interstellar" · "mind-bending Telugu thriller" · "funny Hindi comedy"</p>
        <form className="nl-form" onSubmit={handleNLSearch}>
          <input
            type="text"
            className="nl-input"
            placeholder="Describe what you want to watch…"
            value={nlQuery}
            onChange={(e) => setNlQuery(e.target.value)}
          />
          <button type="submit" className="nl-btn">Search</button>
          {nlResults && (
            <button type="button" className="nl-clear" onClick={() => { setNlResults(null); setNlQuery(""); }}>✕ Clear</button>
          )}
        </form>

        {nlLoading && <p className="loading-sm">Analysing your request…</p>}

        {nlResults && !nlLoading && (
          <>
            <p className="nl-result-count">{nlResults.length} results for "{nlQuery}"</p>
            {nlResults.length === 0 ? (
              <p className="empty">No matches. Try different keywords.</p>
            ) : (
              <div className="grid">
                {nlResults.map((m) => (
                  <MovieCard key={m.id} movie={m} genres={genres}
                    onClick={onMovieClick} onFeedback={onFeedback} onWatch={onWatch}
                    getFeedback={getFeedback} isWatched={isWatched} />
                ))}
              </div>
            )}
          </>
        )}
      </div>

      {/* AI Recommendations */}
      {!nlResults && (
        <>
          <div className="ai-section-header">
            <h2>🤖 Personalised For You</h2>
            {hasHistory && (
              <button className="clear-btn-sm" onClick={onClear} title="Reset AI learning">Reset AI</button>
            )}
          </div>

          {!hasHistory ? (
            <div className="ai-empty">
              <div className="ai-empty-icon">🤖</div>
              <h3>Your AI hasn't learned yet</h3>
              <p>Open any movie, mark it watched, and rate it — the AI learns instantly.</p>
              <div className="ai-legend">
                {Object.entries(FEEDBACK).map(([k, fb]) => (
                  <span key={k} className="ai-legend-item">{fb.emoji} {fb.label} (weight {fb.weight > 0 ? "+" : ""}{fb.weight})</span>
                ))}
              </div>
            </div>
          ) : recommendations.length === 0 ? (
            <p className="ai-no-recs">Rate a few more movies to improve your recommendations.</p>
          ) : (
            <div className="grid">
              {recommendations.map((m) => (
                <MovieCard key={m.id} movie={m} genres={genres}
                  aiScore={m._aiScore}
                  aiExplain={explain(m)}
                  onClick={onMovieClick}
                  onFeedback={onFeedback}
                  onWatch={onWatch}
                  getFeedback={getFeedback}
                  isWatched={isWatched}
                />
              ))}
            </div>
          )}
        </>
      )}
    </div>
  );
}

// ─────────────────────────────────────────────────────────────────────────────
// Main App
// ─────────────────────────────────────────────────────────────────────────────
export default function App() {
  const {
    movies, genres, trending, nowPlaying, upcoming,
    loading, error, tokenMissing, reload, search,
    bgStatus, bgCount,
  } = useMovies();

  const {
    profile, recommendations, markWatched, giveFeedback,
    finishColdStart, clearHistory, getSimilar, doNLSearch,
    explain, insights, topGenres, getFeedback, isWatched,
    needsColdStart,
  } = useAI(movies, genres);

  const [tab, setTab]                     = useState("all");
  const [query, setQuery]                 = useState("");
  const [searchResults, setSearchResults] = useState(null);
  const [langFilter, setLangFilter]       = useState("");
  const [genreFilter, setGenreFilter]     = useState("");
  const [sort, setSort]                   = useState("popularity");
  const [selectedMovie, setSelectedMovie] = useState(null);
  const [prefs, setPrefs]                 = useState({ languages: [], genres: [], minRating: 0 });
  const [searchLoading, setSearchLoading] = useState(false);
  const [showColdStart, setShowColdStart] = useState(false);

  // Show cold start after genres are loaded and user hasn't onboarded
  useEffect(() => {
    if (genres.length > 0 && needsColdStart) setShowColdStart(true);
  }, [genres.length, needsColdStart]);

  const getMatchScore = useCallback((movie) => {
    if (!prefs.languages.length && !prefs.genres.length) return null;
    let score = 0, factors = 0;
    if (prefs.languages.length) { factors += 40; if (prefs.languages.includes(movie.original_language)) score += 40; }
    if (prefs.genres.length) {
      factors += 60;
      const overlap = (movie.genre_ids || []).filter((id) => prefs.genres.includes(id)).length;
      score += Math.min(overlap / prefs.genres.length, 1) * 60;
    }
    return Math.round((score / factors) * 100);
  }, [prefs]);

  useEffect(() => {
    if (!query.trim()) { setSearchResults(null); return; }
    const timer = setTimeout(async () => {
      setSearchLoading(true);
      const results = await search(query, langFilter);
      setSearchResults(results);
      setSearchLoading(false);
    }, 400);
    return () => clearTimeout(timer);
  }, [query, langFilter, search]);

  // Opening a movie marks it as watched (implicit +1 signal)
  const handleMovieClick = useCallback((movie) => {
    setSelectedMovie(movie);
    markWatched(movie);
  }, [markWatched]);

  const displayMovies = useMemo(() => {
    let list = searchResults ?? movies;
    if (tab === "new")      list = nowPlaying;
    if (tab === "upcoming") list = upcoming;
    if (tab === "trending") list = trending;
    if (langFilter)     list = list.filter((m) => m.original_language === langFilter);
    if (genreFilter)    list = list.filter((m) => (m.genre_ids||[]).includes(parseInt(genreFilter)));
    if (prefs.minRating) list = list.filter((m) => m.vote_average >= prefs.minRating);

    if (tab === "foryou") {
      return [...list].map((m) => ({ ...m, _score: getMatchScore(m) ?? 0 }))
        .sort((a, b) => b._score - a._score || b.popularity - a.popularity);
    }
    return [...list].sort((a, b) => {
      switch (sort) {
        case "vote_average":  return b.vote_average - a.vote_average;
        case "release_date":  return (b.release_date||"").localeCompare(a.release_date||"");
        case "title":         return a.title.localeCompare(b.title);
        default:              return b.popularity - a.popularity;
      }
    });
  }, [movies, searchResults, tab, langFilter, genreFilter, sort, prefs, trending, nowPlaying, upcoming, getMatchScore]);

  if (tokenMissing) return <TokenSetup />;

  return (
    <div className="app">
      {/* Cold start onboarding */}
      {showColdStart && (
        <ColdStart
          genres={genres}
          onComplete={(g, l) => { finishColdStart(g, l); setShowColdStart(false); setTab("ai"); }}
        />
      )}

      {/* Header */}
      <header className="header">
        <div className="header-inner">
          <div className="logo">
            <span className="logo-icon">🎬</span>
            <span className="logo-text">WatchLens</span>
            <span className="logo-ai">AI</span>
          </div>
          <div className="search-bar">
            <span className="search-icon">🔍</span>
            <input type="text" placeholder="Search movies…" value={query}
              onChange={(e) => setQuery(e.target.value)} />
            {query && <button className="clear-btn" onClick={() => setQuery("")}>✕</button>}
          </div>
          <button className="refresh-btn" onClick={reload} title="Refresh">↻</button>
        </div>
      </header>

      {/* Tabs */}
      <nav className="tabs">
        {[
          { id:"all",      label:"All Movies"    },
          { id:"trending", label:"🔥 Trending"   },
          { id:"new",      label:"🎭 Now Playing" },
          { id:"upcoming", label:"🗓 Upcoming"    },
          { id:"foryou",   label:"✦ For You"      },
          { id:"ai",       label:"🤖 AI Picks"    },
        ].map((t) => (
          <button key={t.id} className={`tab ${tab === t.id ? "active" : ""}`}
            onClick={() => setTab(t.id)}>{t.label}</button>
        ))}
      </nav>

      <main className="main">
        {/* AI Picks Tab */}
        {tab === "ai" ? (
          <AIPicksTab
            recommendations={recommendations}
            insights={insights}
            topGenres={topGenres}
            genres={genres}
            allMovies={movies}
            onMovieClick={handleMovieClick}
            onFeedback={giveFeedback}
            onWatch={markWatched}
            getFeedback={getFeedback}
            isWatched={isWatched}
            explain={explain}
            onClear={clearHistory}
            doNLSearch={doNLSearch}
          />

        ) : tab === "foryou" ? (
          <div className="foryou-layout">
            <PreferencesPanel genres={genres} prefs={prefs} setPrefs={setPrefs} />
            <div className="foryou-results">
              {displayMovies.length === 0
                ? <div className="empty">Set preferences to see recommendations</div>
                : <div className="grid">
                    {displayMovies.map((m) => (
                      <MovieCard key={m.id} movie={m} genres={genres}
                        matchScore={m._score}
                        onClick={handleMovieClick}
                        onFeedback={giveFeedback}
                        onWatch={markWatched}
                        getFeedback={getFeedback}
                        isWatched={isWatched}
                      />
                    ))}
                  </div>
              }
            </div>
          </div>

        ) : (
          <>
            <div className="filters">
              <select value={langFilter} onChange={(e) => setLangFilter(e.target.value)}>
                {LANG_OPTIONS.map((l) => <option key={l.code} value={l.code}>{l.label}</option>)}
              </select>
              <select value={genreFilter} onChange={(e) => setGenreFilter(e.target.value)}>
                <option value="">All Genres</option>
                {genres.map((g) => <option key={g.id} value={g.id}>{g.name}</option>)}
              </select>
              <select value={sort} onChange={(e) => setSort(e.target.value)}>
                {SORT_OPTIONS.map((s) => <option key={s.value} value={s.value}>{s.label}</option>)}
              </select>
              <span className="count">{displayMovies.length} movies</span>
            </div>

            {loading && (
              <div className="loading-screen">
                <div className="spinner" />
                <p>Fetching latest movies…</p>
              </div>
            )}
            {error && (
              <div className="error-banner">⚠️ {error}<button onClick={reload}>Retry</button></div>
            )}
            {searchLoading && <div className="loading-sm">Searching…</div>}

            {!loading && !error && (
              <div className="grid">
                {displayMovies.map((m) => (
                  <MovieCard key={m.id} movie={m} genres={genres}
                    matchScore={getMatchScore(m)}
                    onClick={handleMovieClick}
                    onFeedback={giveFeedback}
                    onWatch={markWatched}
                    getFeedback={getFeedback}
                    isWatched={isWatched}
                  />
                ))}
                {displayMovies.length === 0 && (
                  <div className="empty">No movies found. Try different filters.</div>
                )}
              </div>
            )}
          </>
        )}
      </main>

      {selectedMovie && (
        <MovieModal
          movie={selectedMovie}
          genres={genres}
          onClose={() => setSelectedMovie(null)}
          onFeedback={giveFeedback}
          onWatch={markWatched}
          getFeedback={getFeedback}
          isWatched={isWatched}
          getSimilar={getSimilar}
          onMovieClick={handleMovieClick}
        />
      )}

      {/* Background fetch pill */}
      {bgStatus && (
        <div className={`bg-fetch-pill ${bgStatus}`}>
          {bgStatus === "fetching"
            ? <><span className="bg-fetch-spinner" />Loading more movies… +{bgCount}</>
            : <>✓ Library ready</>}
        </div>
      )}
    </div>
  );
}
