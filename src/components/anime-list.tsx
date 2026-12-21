"use client";

import { useMemo } from "react";
import type { FilterableAnime, StatusFilter } from "@/types/anime";
import { useAnimeActions } from "@/context/anime-context";
import { groupAnimeBySeries } from "@/lib/anime-groups";
import { AnimeListItem } from "@/components/anime-list-item";

type AnimeListProps = {
  animeList: FilterableAnime[];
  status: StatusFilter;
  showOriginalTitle: boolean;
  showPosterInTableRow: boolean;
  onEdit: (anime: FilterableAnime) => void;
  onDelete: (anime: FilterableAnime) => void;
};

export const AnimeList = ({
  animeList,
  status,
  showOriginalTitle,
  showPosterInTableRow,
  onEdit,
  onDelete,
}: AnimeListProps) => {
  const { updateEpisode } = useAnimeActions();
  const groups = useMemo(() => groupAnimeBySeries(animeList), [animeList]);

  return (
    <div className="rounded-2xl border border-border/60 bg-card/40 p-2 sm:p-5 backdrop-blur-xl shadow-lg transition-all">
      <ul className="divide-y divide-border/60">
        {groups.map((group) => (
          <AnimeListItem
            key={group.key}
            group={group}
            status={status}
            showOriginalTitle={showOriginalTitle}
            showPosterInTableRow={showPosterInTableRow}
            onEdit={onEdit}
            onDelete={onDelete}
            onEpisodeChange={updateEpisode}
          />
        ))}
      </ul>
    </div>
  );
};
