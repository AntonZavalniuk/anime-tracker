"use client";

import { useMemo } from "react";
import type { FilterableAnime, StatusFilter } from "@/types/anime";
import { useAnimeActions } from "@/context/anime-context";
import { groupAnimeBySeries } from "@/lib/anime-groups";
import { AnimeGridCard } from "@/components/anime-grid-card";

type AnimeGridProps = {
  animeList: FilterableAnime[];
  status: StatusFilter;
  showOriginalTitle: boolean;
  onEdit: (anime: FilterableAnime) => void;
  onDelete: (anime: FilterableAnime) => void;
};

export const AnimeGrid = ({
  animeList,
  status,
  showOriginalTitle,
  onEdit,
  onDelete,
}: AnimeGridProps) => {
  const { updateEpisode } = useAnimeActions();
  const groups = useMemo(() => groupAnimeBySeries(animeList), [animeList]);

  return (
    <div className="grid grid-cols-2 gap-3.5 sm:grid-cols-3 md:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5">
      {groups.map((group) => (
        <AnimeGridCard
          key={group.key}
          group={group}
          status={status}
          showOriginalTitle={showOriginalTitle}
          onEdit={onEdit}
          onDelete={onDelete}
          onEpisodeChange={updateEpisode}
        />
      ))}
    </div>
  );
};
