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
import { AnimeRowMenu } from "@/components/anime-row-menu";

type AnimeListItemProps = {
  group: AnimeGroup;
  status: StatusFilter;
  showOriginalTitle: boolean;
  showPosterInTableRow: boolean;
  onEdit: (item: FilterableAnime) => void;
  onDelete: (item: FilterableAnime) => void;
  onEpisodeChange: (id: string, newEpisode: number) => void;
};

const AnimeListItemComponent = ({
  group,
  status,
  showOriginalTitle,
  showPosterInTableRow,
  onEdit,
  onDelete,
  onEpisodeChange,
}: AnimeListItemProps) => {
  const { selected: item, posterUrl, select } = useSelectedSeason(
    group,
    status,
  );

  return (
  <li className="animate-scroll-entry flex items-start sm:items-center justify-between gap-3 sm:gap-6 py-3 px-2 sm:px-3 rounded-xl transition-colors hover:bg-accent/40">
    {/* Title, Original Title, Season Badge */}
    <div className="flex min-w-0 flex-1 items-start sm:items-center gap-3">
      {showPosterInTableRow && (
        <div className="h-17 w-12 sm:h-10.5 sm:w-7.5 shrink-0 overflow-hidden rounded-md bg-muted/60">
          {posterUrl ? (
            <AnimePoster
              src={posterUrl}
              alt=""
              size="x96"
              className="h-full w-full object-cover"
            />
          ) : (
            <PosterPlaceholder title={item.title} className="h-full w-full" />
          )}
        </div>
      )}
      <div className="min-w-0 flex-1 space-y-0.5 sm:max-w-sm">
        <div className="flex items-start sm:items-center gap-2 min-w-0">
          <p
            className="min-w-0 line-clamp-2 sm:truncate text-sm font-semibold leading-snug text-foreground"
            title={item.title}
          >
            {item.title}
          </p>
          <AnimeSeasonPicker
            seasons={group.seasons}
            selectedId={item.id}
            onSelect={select}
          />
          <AnimeRowMenu
            title={item.title}
            onEdit={() => onEdit(item)}
            onDelete={() => onDelete(item)}
            className="-mt-1.5 ml-auto sm:hidden"
          />
        </div>

        {showOriginalTitle && item.originalTitle && (
          <p
            className="truncate text-xs text-muted-foreground"
            title={item.originalTitle}
          >
            {item.originalTitle}
          </p>
        )}

        {item.note && (
          <p
            className="flex items-center gap-1 text-xs text-amber-600/90 dark:text-amber-400/90"
            title={item.note}
          >
            <StickyNote className="h-3 w-3 shrink-0" aria-hidden />
            <span className="truncate italic">{item.note}</span>
          </p>
        )}

        {/* Phone: status + stepper under the title, bar full width */}
        <div className="pt-2 sm:hidden">
          <AnimeEpisodeStepper
            layout="inline"
            animeId={item.id}
            animeTitle={item.title}
            episode={item.episode}
            episodes={item.episodes}
            onEpisodeChange={(newEp) => onEpisodeChange(item.id, newEp)}
            leading={<AnimeStatusBadge variant="dot" status={item.status} />}
          />
        </div>
      </div>
    </div>

    {/* Desktop: Stepper, Status Badge, Action Buttons */}
    <div className="hidden shrink-0 items-center gap-5 sm:flex">
      <AnimeEpisodeStepper
        animeId={item.id}
        animeTitle={item.title}
        episode={item.episode}
        episodes={item.episodes}
        onEpisodeChange={(newEp) => onEpisodeChange(item.id, newEp)}
      />

      <AnimeStatusBadge status={item.status} />

      <div className="flex items-center gap-0.5 sm:gap-1">
        <button
          type="button"
          onClick={() => onEdit(item)}
          title="Edit anime"
          aria-label={`Edit ${item.title}`}
          className="flex h-8 w-8 items-center justify-center rounded-lg text-muted-foreground transition-all hover:bg-accent hover:text-foreground active:scale-95 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500/50"
        >
          <Pencil className="h-4 w-4" />
        </button>

        <button
          type="button"
          onClick={() => onDelete(item)}
          title="Delete anime"
          aria-label={`Delete ${item.title}`}
          className="flex h-8 w-8 items-center justify-center rounded-lg text-muted-foreground transition-all hover:bg-destructive/10 hover:text-destructive active:scale-95 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500/50"
        >
          <Trash2 className="h-4 w-4" />
        </button>
      </div>
    </div>
  </li>
  );
};

export const AnimeListItem = memo(
  AnimeListItemComponent,
  (prev, next) =>
    sameSeasons(prev.group, next.group) &&
    prev.status === next.status &&
    prev.showOriginalTitle === next.showOriginalTitle &&
    prev.showPosterInTableRow === next.showPosterInTableRow &&
    prev.onEdit === next.onEdit &&
    prev.onDelete === next.onDelete &&
    prev.onEpisodeChange === next.onEpisodeChange,
);
