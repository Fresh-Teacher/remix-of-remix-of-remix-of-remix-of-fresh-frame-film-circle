import { useEffect, useMemo, useRef, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { Link, useNavigate } from "@tanstack/react-router";
import { ArrowRight, Clock, Film, Search, TrendingUp, X } from "lucide-react";
import { Button } from "@/components/freshflix/ui/button";
import { useMovieImage } from "@/hooks/freshflix/use-movie-image";
import { mediaKey, releaseSearch } from "@/lib/freshflix/media-browsing";
import { searchMedia } from "@/lib/freshflix/movie-api";
import { normalizeMovieTitle } from "@/lib/freshflix/luganda-movies";
import {
  localSearchCard,
  searchLugandaCatalog,
  searchNonTranslatedCatalog,
} from "@/lib/freshflix/luganda-search";
import {
  clearFreshflixRecentSearches,
  FRESHFLIX_POPULAR_SEARCHES,
  readFreshflixRecentSearches,
  rememberFreshflixSearch,
} from "@/lib/freshflix/search-history";
import type { MediaCardData } from "@/lib/freshflix/tmdb.functions";

type QuickOption =
  | { key: string; type: "search"; label: string; meta: string; search: string; recent?: boolean }
  | { key: string; type: "media"; media: MediaCardData };

/** Keep instant local matches first and do not duplicate them when the remote union arrives. */
export function mergeQuickSearchMedia(local: MediaCardData[], remote: MediaCardData[], limit = 8) {
  const localTitles = new Set(local.map((item) => `${item.kind}-${normalizeMovieTitle(item.title)}-${item.year}`));
  const identities = new Set<string>();
  const merged: MediaCardData[] = [];
  for (const item of [...local, ...remote]) {
    const title = `${item.kind}-${normalizeMovieTitle(item.title)}-${item.year}`;
    if (!local.includes(item) && localTitles.has(title)) continue;
    const identity = mediaKey(item);
    if (identities.has(identity)) continue;
    identities.add(identity);
    merged.push(item);
    if (merged.length >= limit) break;
  }
  return merged;
}

export function QuickSearch() {
  const navigate = useNavigate();
  const inputRef = useRef<HTMLInputElement>(null);
  const triggerRef = useRef<HTMLButtonElement>(null);
  const rootRef = useRef<HTMLDivElement>(null);
  const [input, setInput] = useState("");
  const [remoteQuery, setRemoteQuery] = useState("");
  const [recent, setRecent] = useState<string[]>([]);
  const [active, setActive] = useState(-1);
  const [listOpen, setListOpen] = useState(false);
  const [mobileOpen, setMobileOpen] = useState(false);
  const query = input.trim();
  const localMedia = useMemo(() => [
    ...searchLugandaCatalog(query, 6).map(({ movie }) => localSearchCard(movie)),
    ...searchNonTranslatedCatalog(query, 6).map(localSearchCard),
  ], [query]);
  const { data: remote = [], isFetching, isError } = useQuery({
    queryKey: ["freshflix-quick-search", remoteQuery],
    queryFn: () => searchMedia({ data: { q: remoteQuery } }),
    enabled: listOpen && remoteQuery.length >= 2,
    staleTime: 60_000,
  });

  useEffect(() => {
    if (!listOpen) return;
    setRecent(readFreshflixRecentSearches());
    const timer = setTimeout(() => setRemoteQuery(query), 250);
    return () => clearTimeout(timer);
  }, [listOpen, query]);

  useEffect(() => {
    if (!mobileOpen) return;
    const frame = requestAnimationFrame(() => inputRef.current?.focus());
    return () => cancelAnimationFrame(frame);
  }, [mobileOpen]);

  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      const target = event.target as HTMLElement | null;
      const typing = target && (target.isContentEditable || /^(INPUT|TEXTAREA|SELECT)$/.test(target.tagName));
      const shortcut = (event.metaKey || event.ctrlKey) && event.key.toLowerCase() === "k";
      if (!shortcut && (event.key !== "/" || typing || event.metaKey || event.ctrlKey || event.altKey)) return;
      event.preventDefault();
      setListOpen(true);
      if (window.matchMedia("(min-width: 640px)").matches) inputRef.current?.focus();
      else setMobileOpen(true);
    };
    document.addEventListener("keydown", onKeyDown);
    return () => document.removeEventListener("keydown", onKeyDown);
  }, []);

  useEffect(() => {
    if (!listOpen && !mobileOpen) return;
    const onPointerDown = (event: PointerEvent) => {
      if (rootRef.current?.contains(event.target as Node)) return;
      setListOpen(false);
      setMobileOpen(false);
      setActive(-1);
    };
    document.addEventListener("pointerdown", onPointerDown);
    return () => document.removeEventListener("pointerdown", onPointerDown);
  }, [listOpen, mobileOpen]);

  const options = useMemo<QuickOption[]>(() => {
    if (query) {
      return mergeQuickSearchMedia(localMedia, remote).map((media) => ({
        key: `media-${mediaKey(media)}`,
        type: "media",
        media,
      }));
    }
    const searches = [
      ...recent,
      ...FRESHFLIX_POPULAR_SEARCHES.filter((item) => !recent.some((saved) => saved.toLowerCase() === item.toLowerCase())),
    ];
    return searches.map((value) => ({
      key: `search-${value}`,
      type: "search",
      label: value,
      meta: recent.includes(value) ? "Recent search" : "Popular search",
      search: value,
      ...(recent.includes(value) ? { recent: true } : {}),
    }));
  }, [localMedia, query, recent, remote]);

  useEffect(() => {
    if (active >= options.length) setActive(-1);
    if (active >= 0) document.getElementById(`freshflix-quick-option-${active}`)?.scrollIntoView({ block: "nearest" });
  }, [active, options.length]);

  const closeAll = () => {
    setListOpen(false);
    setMobileOpen(false);
    setActive(-1);
  };
  const viewAll = (value = query) => {
    const next = value.trim();
    if (next) setRecent(rememberFreshflixSearch(next));
    closeAll();
    void navigate({ to: "/freshflix/search", search: { q: next } });
  };
  const openMedia = (media: MediaCardData) => {
    if (query) setRecent(rememberFreshflixSearch(query));
    closeAll();
    if (media.kind === "tv") {
      void navigate({ to: "/freshflix/tv/$id", params: { id: String(media.id) } });
    } else {
      void navigate({ to: "/freshflix/movie/$id", params: { id: String(media.id) }, search: releaseSearch(media) });
    }
  };
  const choose = (option: QuickOption) => {
    if (option.type === "media") openMedia(option.media);
    else viewAll(option.search);
  };
  const closeMobile = () => {
    closeAll();
    triggerRef.current?.focus();
  };

  return (
    <>
      <div className={`${mobileOpen ? "absolute inset-x-3 top-2 z-30 flex items-center gap-1" : "hidden"} sm:static sm:z-auto sm:mx-auto sm:block sm:w-full sm:max-w-xl sm:flex-1`}>
        <div ref={rootRef} className="relative min-w-0 flex-1">
          <form
            role="search"
            aria-label="FreshFlix search"
            className="search-field h-12 gap-2 rounded-full px-4 py-0"
            onSubmit={(event) => { event.preventDefault(); viewAll(); }}
          >
            <Search aria-hidden="true" className="h-4 w-4 shrink-0 text-muted-foreground" />
            <input
              ref={inputRef}
              value={input}
              type="search"
              autoComplete="off"
              spellCheck={false}
              enterKeyHint="search"
              placeholder="Movies, series, VJs…"
              aria-label="Search FreshFlix"
              role="combobox"
              aria-autocomplete="list"
              aria-expanded={listOpen}
              aria-controls="freshflix-header-options"
              aria-activedescendant={active >= 0 ? `freshflix-quick-option-${active}` : undefined}
              className="min-w-0 flex-1 bg-transparent text-sm text-foreground outline-none placeholder:text-muted-foreground"
              onFocus={() => setListOpen(true)}
              onChange={(event) => { setInput(event.target.value); setListOpen(true); setActive(-1); }}
              onKeyDown={(event) => {
                if ((event.key === "ArrowDown" || event.key === "ArrowUp") && options.length > 0) {
                  event.preventDefault();
                  setListOpen(true);
                  setActive((previous) => event.key === "ArrowDown" ? (previous + 1) % options.length : (previous <= 0 ? options.length - 1 : previous - 1));
                }
                if (event.key === "Enter" && active >= 0) {
                  event.preventDefault();
                  const option = options[active];
                  if (option) choose(option);
                } else if (event.key === "Enter") {
                  event.preventDefault();
                  viewAll();
                }
                if (event.key === "Escape") {
                  event.preventDefault();
                  if (mobileOpen) closeMobile();
                  else { setListOpen(false); setActive(-1); }
                }
              }}
            />
            {input && (
              <Button type="button" variant="ghost" size="icon" aria-label="Clear search" className="h-8 w-8" onClick={() => { setInput(""); setRemoteQuery(""); setActive(-1); setListOpen(true); inputRef.current?.focus(); }}>
                <X />
              </Button>
            )}
          </form>

          {listOpen && (
            <div className="absolute inset-x-0 top-[calc(100%+0.5rem)] z-[80] overflow-hidden rounded-2xl border border-border bg-popover text-popover-foreground shadow-2xl">
              <div className="max-h-[min(32rem,calc(100dvh-5rem))] overflow-y-auto overscroll-contain p-2">
                <div className="flex min-h-9 items-center justify-between px-2 text-xs font-semibold uppercase text-muted-foreground">
                  <span>{query ? "Suggestions" : "Recent & popular"}</span>
                  {!query && recent.length > 0 && (
                    <Button type="button" variant="link" className="h-8 px-2 text-xs" onClick={() => { clearFreshflixRecentSearches(); setRecent([]); }}>Clear recent</Button>
                  )}
                </div>
                <div role="status" aria-live="polite" className="px-2 pb-1 text-xs text-muted-foreground">
                  {query && isFetching && (localMedia.length ? "Local matches shown. Finding more…" : "Searching…")}
                  {query && isError && !isFetching && (localMedia.length ? "More results are unavailable; catalog matches still work." : "Search is unavailable. Please try again.")}
                  {query && !isFetching && !isError && options.length === 0 && remoteQuery === query && `No matches for “${query}”.`}
                </div>
                <div id="freshflix-header-options" role="listbox" aria-label={query ? "Movie suggestions" : "Suggested searches"} aria-busy={isFetching}>
                  {options.map((option, index) => option.type === "media" ? (
                    <MediaOption key={option.key} media={option.media} index={index} active={active === index} onSelect={() => choose(option)} />
                  ) : (
                    <Link
                      key={option.key}
                      to="/freshflix/search"
                      search={{ q: option.search }}
                      role="option"
                      id={`freshflix-quick-option-${index}`}
                      aria-selected={active === index}
                      className={optionClass(active === index)}
                      onClick={() => choose(option)}
                    >
                      <span className="flex h-12 w-10 shrink-0 items-center justify-center rounded-lg bg-muted">
                        {option.recent ? <Clock aria-hidden="true" className="text-primary" /> : <TrendingUp aria-hidden="true" className="text-primary" />}
                      </span>
                      <span className="min-w-0 flex-1">
                        <strong className="block truncate font-semibold text-foreground">{option.label}</strong>
                        <small className="mt-0.5 block text-xs text-muted-foreground">{option.meta}</small>
                      </span>
                      <ArrowRight aria-hidden="true" className="shrink-0 text-muted-foreground" />
                    </Link>
                  ))}
                </div>
              </div>
              <div className="border-t border-border p-2">
                <Link to="/freshflix/search" search={{ q: query }} className="flex min-h-11 items-center justify-between rounded-xl px-3 text-sm font-semibold text-foreground hover:bg-secondary" onClick={() => viewAll()}>
                  <span className="truncate">{query ? `View all results for “${query}”` : "Browse full search"}</span>
                  <ArrowRight aria-hidden="true" className="ml-3 shrink-0" />
                </Link>
              </div>
            </div>
          )}
        </div>
        {mobileOpen && <Button type="button" variant="ghost" size="icon" className="h-12 w-10 shrink-0 bg-background" aria-label="Close search" onClick={closeMobile}><X /></Button>}
      </div>
      <Button
        ref={triggerRef}
        type="button"
        variant="ghost"
        size="icon"
        className="ml-auto h-11 w-11 shrink-0 sm:hidden"
        aria-label="Search"
        aria-keyshortcuts="Meta+K Control+K /"
        aria-expanded={mobileOpen}
        onClick={() => { setMobileOpen(true); setListOpen(true); }}
      >
        <Search className="h-5 w-5" />
      </Button>
    </>
  );
}

function optionClass(active: boolean) {
  return `flex min-h-16 w-full items-center gap-3 rounded-xl px-2 py-2 text-left outline-none transition-colors hover:bg-secondary focus-visible:bg-secondary ${active ? "bg-secondary" : ""}`;
}

function MediaOption({ media, index, active, onSelect }: { media: MediaCardData; index: number; active: boolean; onSelect: () => void }) {
  const { src, onLoad, onError } = useMovieImage(media);
  const type = media.kind === "tv" ? "Series" : media.id < 0 ? (media.lugandaVj ?? "Non-translated") : "Film";
  const content = (
    <>
      <span className="flex h-16 w-12 shrink-0 items-center justify-center overflow-hidden rounded-lg bg-muted">
        {src ? (
          <img src={src} srcSet={quickPosterSrcSet(src)} sizes="48px" alt="" loading="lazy" decoding="async" onLoad={onLoad} onError={onError} className="h-full w-full object-cover" />
        ) : <Film aria-hidden="true" className="text-primary" />}
      </span>
      <span className="min-w-0 flex-1">
        <strong className="block truncate font-semibold text-foreground">{media.title}</strong>
        <small className="mt-1 block truncate text-xs text-muted-foreground">{type}{media.year ? ` · ${media.year}` : ""}</small>
      </span>
      <ArrowRight aria-hidden="true" className="shrink-0 text-muted-foreground" />
    </>
  );
  const shared = {
    role: "option",
    id: `freshflix-quick-option-${index}`,
    "aria-selected": active,
    className: optionClass(active),
    onClick: onSelect,
  };
  return media.kind === "tv" ? (
    <Link to="/freshflix/tv/$id" params={{ id: String(media.id) }} {...shared}>{content}</Link>
  ) : (
    <Link to="/freshflix/movie/$id" params={{ id: String(media.id) }} search={releaseSearch(media)} {...shared}>{content}</Link>
  );
}

function quickPosterSrcSet(src: string) {
  const match = /^https:\/\/image\.tmdb\.org\/t\/p\/[^/]+(\/.*)$/.exec(src);
  if (!match) return undefined;
  return `https://image.tmdb.org/t/p/w92${match[1]} 92w, https://image.tmdb.org/t/p/w185${match[1]} 185w`;
}
