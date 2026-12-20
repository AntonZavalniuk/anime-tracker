"use client";

import { memo } from "react";
import { Pencil, StickyNote, Trash2 } from "lucide-react";
import type { AnimeGroup, FilterableAnime, StatusFilter } from "@/types/anime";
import { AnimeSeasonPicker } from "@/components/anime-season-picker";
import { useSelectedSeason } from "@/hooks/use-selected-season";
import { sameSeasons } from "@/lib/anime-groups";
import { AnimePoster } from "@/components/anime-poster";
import { PosterPlaceholder } from "@/components/poster-placeholder";
import { AnimeStatusBadge } from "@/components/anime-status-badge";
import { AnimeEpisodeStepper } from "@/components/anime-episode-stepper";

type AnimeGridCardProps = {
  group: AnimeGroup;
  status: StatusFilter;
  showOriginalTitle: boolean;
  onEdit: (item: FilterableAnime) => void;
  onDelete: (item: FilterableAnime) => void;
  onEpisodeChange: (id: string, newEpisode: number) => void;
};

const AnimeGridCardComponent = ({
  group,
  status,
  showOriginalTitle,
  onEdit,
  onDelete,
  onEpisodeChange,
}: AnimeGridCardProps) => {
  const { selected: item, posterUrl, select } = useSelectedSeason(
    group,
    status,
  );

  return (
  <div className="group animate-scroll-entry relative flex flex-col overflow-hidden rounded-2xl border border-border/60 bg-card/50 shadow-md transition-all duration-300 hover:border-border hover:shadow-xl">
    {/* Poster / Image Section */}
    <div className="relative aspect-3/4 w-full overflow-hidden bg-muted/40">
      {posterUrl ? (
        <AnimePoster
          src={posterUrl}
          alt={item.title}
          size="preview"
          className="h-full w-full object-cover transition-transform duration-500 group-hover:scale-105"
        />
      ) : (
        <PosterPlaceholder title={item.title} className="h-full w-full" />
      )}

      {/* Gradient overlay for readability */}
      <div className="absolute inset-0 bg-linear-to-t from-black/95 via-black/35 to-black/30" />

      {/* Top Badges */}
      <div className="absolute top-2.5 inset-x-2.5 flex items-center justify-between gap-1.5 z-10">
        <AnimeSeasonPicker
          seasons={group.seasons}
          selectedId={item.id}
          onSelect={select}
        />

        <AnimeStatusBadge status={item.status} variant="card" />
      </div>

      {/* Action Buttons (Edit / Delete) */}
      <div className="absolute right-2.5 bottom-16 z-10 flex items-center gap-1.5 opacity-90 transition-opacity group-hover:opacity-100 focus-within:opacity-100">
        <button
          type="button"
          onClick={() => onEdit(item)}
          title="Edit anime"
          aria-label={`Edit ${item.title}`}
          className="flex h-8 w-8 cursor-pointer items-center justify-center rounded-xl border border-white/20 bg-black/70 text-white/90 shadow-md transition-all hover:bg-black/90 hover:text-white active:scale-95 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white/80"
        >
          <Pencil className="h-3.5 w-3.5" />
        </button>

        <button
          type="button"
          onClick={() => onDelete(item)}
          title="Delete anime"
          aria-label={`Delete ${item.title}`}
          className="flex h-8 w-8 cursor-pointer items-center justify-center rounded-xl border border-white/20 bg-black/70 text-white/90 shadow-md transition-all hover:bg-destructive hover:text-white active:scale-95 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white/80"
        >
          <Trash2 className="h-3.5 w-3.5" />
        </button>
      </div>

      {/* Titles at the bottom of the poster */}
      <div className="absolute inset-x-2.5 bottom-2.5 z-10 space-y-0.5">
        <p
          className="line-clamp-2 text-sm font-bold text-white drop-shadow-sm leading-tight"
          title={item.title}
        >
          {item.title}
        </p>
        {showOriginalTitle && item.originalTitle && (
          <p
            className="truncate text-[11px] text-white/70 drop-shadow-xs"
            title={item.originalTitle}
          >
            {item.originalTitle}
          </p>
        )}
        {item.note && (
          <p
            className="flex items-center gap-1 text-[11px] text-amber-300 drop-shadow-xs"
            title={item.note}
          >
            <StickyNote className="h-3 w-3 shrink-0" aria-hidden />
            <span className="truncate italic">{item.note}</span>
          </p>
        )}
      </div>
    </div>

    {/* Bottom Section: Stepper & Progress Bar */}
    <div className="flex flex-col items-center justify-center border-t border-border/40 bg-card/90 p-2.5 dark:bg-card/70">
      <AnimeEpisodeStepper
        animeId={item.id}
        animeTitle={item.title}
        episode={item.episode}
        episodes={item.episodes}
        onEpisodeChange={(newEp) => onEpisodeChange(item.id, newEp)}
        className="w-full"
      />
    </div>
  </div>
  );
};

export const AnimeGridCard = memo(
  AnimeGridCardComponent,
  (prev, next) =>
    sameSeasons(prev.group, next.group) &&
    prev.status === next.status &&
    prev.showOriginalTitle === next.showOriginalTitle &&
    prev.onEdit === next.onEdit &&
    prev.onDelete === next.onDelete &&
    prev.onEpisodeChange === next.onEpisodeChange,
);
