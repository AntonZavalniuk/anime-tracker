"use client";

import type { FilterableAnime } from "@/types/anime";
import { useAnimeActions } from "@/context/anime-context";
import { AnimeGridCard } from "@/components/anime-grid-card";

type AnimeGridProps = {
  animeList: FilterableAnime[];
  showOriginalTitle: boolean;
  onEdit: (anime: FilterableAnime) => void;
  onDelete: (anime: FilterableAnime) => void;
};

export const AnimeGrid = ({
  animeList,
  showOriginalTitle,
  onEdit,
  onDelete,
}: AnimeGridProps) => {
  const { updateEpisode } = useAnimeActions();

  return (
    <div className="grid grid-cols-2 gap-3.5 sm:grid-cols-3 md:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5">
      {animeList.map((item) => (
        <AnimeGridCard
          key={item.id}
          item={item}
          showOriginalTitle={showOriginalTitle}
          onEdit={onEdit}
          onDelete={onDelete}
          onEpisodeChange={updateEpisode}
        />
      ))}
    </div>
  );
};
