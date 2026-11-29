"use client";

import type { FilterableAnime } from "@/types/anime";
import { useAnimeActions } from "@/context/anime-context";
import { AnimeListItem } from "@/components/anime-list-item";

type AnimeListProps = {
  animeList: FilterableAnime[];
  showOriginalTitle: boolean;
  showPosterInTableRow: boolean;
  onEdit: (anime: FilterableAnime) => void;
  onDelete: (anime: FilterableAnime) => void;
};

export const AnimeList = ({
  animeList,
  showOriginalTitle,
  showPosterInTableRow,
  onEdit,
  onDelete,
}: AnimeListProps) => {
  const { updateEpisode } = useAnimeActions();

  return (
    <div className="rounded-2xl border border-border/60 bg-card/40 p-3 sm:p-5 backdrop-blur-xl shadow-lg transition-all">
      <ul className="divide-y divide-border/60">
        {animeList.map((item) => (
          <AnimeListItem
            key={item.id}
            item={item}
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
