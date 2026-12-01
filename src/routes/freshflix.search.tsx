import { mediaKey } from "@/lib/freshflix/media-browsing";
import type { MediaCardData } from "@/lib/freshflix/movie-catalog";
import { baseVjName, cardBadge, vjSlug } from "@/lib/freshflix/luganda-movies";
import { freshflixHead } from "@/lib/freshflix/page-meta";
import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { useEffect, useMemo, useRef, useState } from "react";
import { Clock, RotateCw, Search, TrendingUp, X } from "lucide-react";
import { searchMedia } from "@/lib/freshflix/movie-api";
import { MediaCard } from "@/components/freshflix/MediaCard";
import { AdSenseBanner } from "@/components/freshflix/AdSenseBanner";
import { Button } from "@/components/freshflix/ui/button";
import { searchLugandaSeries } from "@/lib/freshflix/luganda-series";
import { getVjIntent, localSearchCard, searchLugandaCatalog, searchNonTranslatedCatalog } from "@/lib/freshflix/luganda-search";
import {
  clearFreshflixRecentSearches,
  FRESHFLIX_POPULAR_SEARCHES,
  readFreshflixRecentSearches,
  rememberFreshflixSearch,
} from "@/lib/freshflix/search-history";

export const Route = createFileRoute("/freshflix/search")({
  staticData: { sitemap: false },
  validateSearch: (s: Record<string, unknown>) => ({
    q: typeof s["q"] === "string" ? s["q"] : "",
    ...(typeof s["type"] === "string" && s["type"] !== "all" ? { type: s["type"] } : {}),
  }),
  head: () => freshflixHead({ path: "/freshflix/search", title: "Search movies & series — FRESHFLIX", description: "Find movies, Luganda translations, TV series and trailers on Freshflix with fuzzy title and VJ search.", noindex: true }),
  component: SearchPage,
});

function SearchPage() {
  const { q, type } = Route.useSearch();
  const filter: FilterId = FILTERS.some((f) => f.id === type) ? (type as FilterId) : "all";
  const navigate = useNavigate({ from: "/freshflix/search" });
  const [text, setText] = useState(q);
  const [recent, setRecent] = useState<string[]>([]);
  const inputRef = useRef<HTMLInputElement>(null);
  const query = q.trim();
  const hasQuery = query.length > 0;
  const localCards = useMemo(() => [
    ...searchLugandaCatalog(query, 24).map(({ movie }) => localSearchCard(movie)),
    ...searchLugandaSeries(query, 24),
    ...searchNonTranslatedCatalog(query, 24).map(localSearchCard),
  ], [query]);
  const vjIntent = useMemo(() => getVjIntent(query), [query]);
  const { data = [], isFetching, isError, refetch } = useQuery({
    queryKey: ["freshflix-search", query],
    queryFn: () => searchMedia({ data: { q: query } }),
    enabled: hasQuery,
    staleTime: 60_000,
  });

  useEffect(() => { setRecent(readFreshflixRecentSearches()); }, []);
  useEffect(() => { setText(q); }, [q]);
  useEffect(() => {
    const value = text.trim();
    if (value === query) return;
    const timer = setTimeout(() => void navigate({ search: (prev) => ({ ...prev, q: value }), replace: true }), 250);
    return () => clearTimeout(timer);
  }, [text, query, navigate]);
  useEffect(() => {
    if (!query || data.length === 0) return;
    const timer = setTimeout(() => setRecent(rememberFreshflixSearch(query)), 1200);
    return () => clearTimeout(timer);
  }, [query, data.length]);

  const submit = (value: string) => {
    const next = value.trim();
    setText(next);
    if (next) setRecent(rememberFreshflixSearch(next));
    void navigate({ search: (prev) => ({ ...prev, q: next }) });
  };
  const clearRecent = () => { clearFreshflixRecentSearches(); setRecent([]); };
  // A successful empty remote reply must never hide playable local matches.
  const results = useMemo(() => {
    const seen = new Set<string>();
    return [...data, ...localCards].filter((item) => {
      const key = mediaKey(item);
      if (seen.has(key)) return false;
      seen.add(key);
      return true;
    });
  }, [data, localCards]);
  const groups = buildGroups(results, vjIntent).filter((g) => filter === "all" || g.id === filter);
  const total = groups.reduce((n, g) => n + g.items.length, 0);

  return (
    <div className="px-5 pb-20 pt-28 sm:px-10">
      <h1 className="font-display text-4xl text-foreground">Search</h1>
      <p className="mt-2 text-sm text-muted-foreground">Find movies, series and Luganda translators — even with a partial or misspelled name.</p>
      <form
        role="search"
        className="search-field mt-6"
        onSubmit={(event) => { event.preventDefault(); submit(text); }}
      >
        <Search className="h-5 w-5 shrink-0 text-muted-foreground" aria-hidden="true" />
        <input
          ref={inputRef}
          autoFocus
          type="search"
          enterKeyHint="search"
          autoComplete="off"
          spellCheck={false}
          aria-label="Search FreshFlix movies, series and VJs"
          value={text}
          onChange={(event) => setText(event.target.value)}
          onKeyDown={(event) => { if (event.key === "Escape") submit(""); }}
          placeholder="Movies, series, VJs…"
          className="min-w-0 flex-1 bg-transparent text-lg text-foreground outline-none placeholder:text-muted-foreground"
        />
        {text && <Button type="button" variant="ghost" size="icon" aria-label="Clear search" onClick={() => { submit(""); inputRef.current?.focus(); }}><X /></Button>}
      </form>

      {!hasQuery && (
        <div className="mt-8 space-y-8">
          {recent.length > 0 && (
            <section aria-labelledby="freshflix-recent-searches">
              <div className="mb-3 flex items-center justify-between gap-3">
                <h2 id="freshflix-recent-searches" className="font-display text-xl text-foreground">Recent searches</h2>
                <Button type="button" variant="link" onClick={clearRecent}>Clear</Button>
              </div>
              <div className="flex flex-wrap gap-2">
                {recent.map((value) => <Button key={value} type="button" variant="secondary" className="h-auto min-h-11 rounded-full px-4 py-2" onClick={() => submit(value)}><Clock aria-hidden="true" />{value}</Button>)}
              </div>
            </section>
          )}
          <section aria-labelledby="freshflix-popular-searches">
            <h2 id="freshflix-popular-searches" className="mb-3 font-display text-xl text-foreground">Popular genres & VJs</h2>
            <div className="flex flex-wrap gap-2">
              {FRESHFLIX_POPULAR_SEARCHES.map((value) => <Button key={value} type="button" variant="secondary" className="h-auto min-h-11 rounded-full px-4 py-2" onClick={() => submit(value)}><TrendingUp aria-hidden="true" />{value}</Button>)}
            </div>
          </section>
        </div>
      )}

      {hasQuery && (
        <div className="mt-6 flex flex-wrap gap-2" role="group" aria-label="Filter results">
          {FILTERS.map((f) => (
            <Button key={f.id} type="button" variant={filter === f.id ? "default" : "secondary"} aria-pressed={filter === f.id} className="h-auto min-h-10 rounded-full px-4 py-2"
              onClick={() => void navigate({ search: (prev) => ({ ...prev, type: f.id }), replace: true })}>{f.label}</Button>
          ))}
        </div>
      )}
      {hasQuery && isFetching && <p role="status" className="mt-6 text-sm text-muted-foreground">Finding more movies and trailers…</p>}
      {hasQuery && isError && !isFetching && (
        <div className="mt-6 flex flex-wrap items-center gap-3">
          <p role="alert" className="text-sm text-muted-foreground">Online results are unavailable right now. Showing movies from our catalog.</p>
          <Button type="button" variant="secondary" onClick={() => void refetch()}><RotateCw aria-hidden="true" />Retry online search</Button>
        </div>
      )}
      {hasQuery && (
        <div aria-live="polite">
          {groups.filter((g) => g.items.length).map((group, index) => (
            <section key={group.title} className="mt-10" aria-labelledby={`search-group-${index}`}>
              <h2 id={`search-group-${index}`} className="mb-4 font-display text-xl text-foreground">{group.title} <span className="font-sans text-sm text-muted-foreground">({group.items.length})</span></h2>
              <div className="grid grid-cols-2 gap-x-4 gap-y-6 sm:grid-cols-[repeat(auto-fill,minmax(11rem,1fr))] [&>a]:w-full">
                {group.items.map((m) => <MediaCard key={mediaKey(m)} m={m} />)}
              </div>
            </section>
          ))}
          {total === 0 && !isFetching && (
            <div className="mt-10">
              <p className="text-muted-foreground">No results for “{query}”. Try a different spelling or one of these:</p>
              <div className="mt-4 flex flex-wrap gap-2">
                {FRESHFLIX_POPULAR_SEARCHES.map((value) => <Button key={value} type="button" variant="secondary" className="h-auto min-h-11 rounded-full px-4 py-2" onClick={() => submit(value)}><TrendingUp aria-hidden="true" />{value}</Button>)}
              </div>
            </div>
          )}
        </div>
      )}
      {data.length > 0 && <AdSenseBanner key={query} unit="catalog" />}
    </div>
  );
}

const FILTERS = [
  { id: "all", label: "All" },
  { id: "translated", label: "Translated" },
  { id: "non-translated", label: "Non-Translated" },
  { id: "trailers", label: "Trailers & Series" },
] as const;
type FilterId = (typeof FILTERS)[number]["id"];

function buildGroups(items: MediaCardData[], vjIntent: string | null) {
  const translated = items.filter((m) => cardBadge(m) === "translated");
  const original = items.filter((m) => cardBadge(m) === "non-translated");
  const trailers = items.filter((m) => cardBadge(m) === "trailer");
  const wanted = vjIntent ? vjSlug(baseVjName(vjIntent)) : null;
  const byVj = wanted ? translated.filter((m) => m.lugandaVj && vjSlug(baseVjName(m.lugandaVj)) === wanted) : [];
  const series = translated.filter((m) => m.kind === "tv" && !byVj.includes(m));
  const rest = translated.filter((m) => m.kind !== "tv" && !byVj.includes(m));
  return [
    ...(byVj.length ? [{ id: "translated" as FilterId, title: `Translated by ${vjIntent}`, items: byVj }] : []),
    { id: "translated" as FilterId, title: byVj.length ? "More translated movies" : "Translated movies", items: rest },
    { id: "translated" as FilterId, title: "Translated series", items: series },
    { id: "non-translated" as FilterId, title: "Non-translated movies", items: original },
    { id: "trailers" as FilterId, title: "Trailers & series", items: trailers },
  ];
}
