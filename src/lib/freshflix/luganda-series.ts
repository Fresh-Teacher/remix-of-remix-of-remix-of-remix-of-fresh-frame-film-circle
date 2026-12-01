import rawSeries from "@/data/freshflix/luganda-series.json";
import { normalizeMovieTitle } from "./luganda-movies";
import type { MediaCardData } from "./movie-catalog";

export type SeriesSeason = { season: number; episodes: number };
export type LugandaSeries = {
  title: string;
  vj: string;
  slug: string;
  thumbnail: string | null;
  /** Episode URL with `{n}` for the running episode number across all seasons. */
  template: string;
  seasons: SeriesSeason[];
};

const series = rawSeries as LugandaSeries[];

// Negative IDs in the "tv" kind are local series; hash the slug so reordering keeps links stable.
const byId = new Map<number, LugandaSeries>();
const idBySlug = new Map<string, number>();
for (const entry of series) {
  let hash = 2166136261;
  for (const char of `series:${entry.slug}`) hash = Math.imul(hash ^ char.charCodeAt(0), 16777619) >>> 0;
  let id = -(hash || 1);
  while (byId.has(id)) id -= 1;
  byId.set(id, entry);
  idBySlug.set(entry.slug, id);
}

export function listLugandaSeries(): readonly LugandaSeries[] { return series; }
export function findLocalSeries(id: number): LugandaSeries | null { return byId.get(id) ?? null; }
export function localSeriesId(entry: LugandaSeries): number { return idBySlug.get(entry.slug) ?? 0; }

export function seriesCard(entry: LugandaSeries): MediaCardData {
  return {
    id: localSeriesId(entry), kind: "tv", title: entry.title, year: "", poster: entry.thumbnail,
    backdrop: null, rating: 0, overview: "", ...(entry.vj ? { lugandaVj: entry.vj } : {}), genreIds: [],
  };
}

export function totalEpisodes(entry: Pick<LugandaSeries, "seasons">): number {
  return entry.seasons.reduce((n, s) => n + s.episodes, 0);
}

/** Episodes are numbered continuously across seasons on the source server. */
export function episodeNumber(entry: Pick<LugandaSeries, "seasons">, seasonIndex: number, episode: number): number {
  let n = 0;
  for (let i = 0; i < seasonIndex && i < entry.seasons.length; i++) n += entry.seasons[i]?.episodes ?? 0;
  return n + episode;
}

export function episodeUrl(entry: Pick<LugandaSeries, "seasons" | "template">, seasonIndex: number, episode: number): string {
  return entry.template.replace("{n}", String(episodeNumber(entry, seasonIndex, episode)));
}

export function hasLocalSeries(title: string): boolean {
  const key = normalizeMovieTitle(title);
  return series.some((s) => normalizeMovieTitle(s.title) === key);
}

export function searchLugandaSeries(query: string, limit = 24): MediaCardData[] {
  const q = normalizeMovieTitle(query);
  if (!q) return [];
  const words = q.split(" ");
  const scored: { entry: LugandaSeries; score: number }[] = [];
  for (const entry of series) {
    const title = normalizeMovieTitle(entry.title);
    const vj = normalizeMovieTitle(entry.vj);
    let score = 0;
    if (title === q) score = 100;
    else if (title.startsWith(q)) score = 80;
    else if (title.includes(q)) score = 60;
    else if (words.every((w) => title.includes(w) || vj.includes(w))) score = 40;
    if (score) scored.push({ entry, score });
  }
  return scored.sort((a, b) => b.score - a.score).slice(0, limit).map(({ entry }) => seriesCard(entry));
}
