import { createFileRoute } from "@tanstack/react-router";
import { useMemo, useState } from "react";
import { freshflixHead } from "@/lib/freshflix/page-meta";
import { LandscapeCard } from "@/components/freshflix/LandscapeCard";
import { listLugandaSeries, searchLugandaSeries, seriesCard } from "@/lib/freshflix/luganda-series";

export const Route = createFileRoute("/freshflix/series")({
  head: () => freshflixHead({
    path: "/freshflix/series",
    title: "Luganda Translated Series — FRESHFLIX",
    description: "Watch Luganda translated TV series by your favourite VJs, season by season, on FRESHFLIX.",
  }),
  component: SeriesListPage,
});

function SeriesListPage() {
  const [filter, setFilter] = useState("");
  const all = useMemo(() => listLugandaSeries().map(seriesCard), []);
  const items = filter.trim() ? searchLugandaSeries(filter, 500) : all;
  return (
    <div className="px-4 pb-20 pt-28 sm:px-10">
      <h1 className="font-display text-4xl text-foreground">Luganda Series</h1>
      <p className="mt-2 text-sm text-muted-foreground">{all.length} translated series, every season and episode.</p>
      <input
        type="search"
        aria-label="Filter series"
        placeholder="Filter by title or VJ"
        value={filter}
        onChange={(e) => setFilter(e.target.value)}
        className="mt-5 min-h-11 w-full max-w-md rounded-md border border-border bg-background px-3 text-sm text-foreground"
      />
      {items.length === 0 ? (
        <p className="mt-10 text-muted-foreground">No series match that name.</p>
      ) : (
        <div className="mt-6 grid grid-cols-2 gap-x-3 gap-y-6 sm:grid-cols-3 lg:grid-cols-5">
          {items.map((m, i) => <LandscapeCard key={m.id} m={m} grid priority={i < 4} />)}
        </div>
      )}
    </div>
  );
}
