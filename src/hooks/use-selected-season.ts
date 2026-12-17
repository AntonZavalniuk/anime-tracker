import { useState } from "react";
import { pickDefaultSeason } from "@/lib/anime-groups";
import { toRealPosterUrl } from "@/lib/poster";
import type { AnimeGroup, FilterableAnime, StatusFilter } from "@/types/anime";

/**
 * The season a grouped row currently shows. Until the user picks one it is
 * the default for the tab; if the picked season disappears (deleted, moved)
 * the default is used again.
 */
export const useSelectedSeason = (group: AnimeGroup, status: StatusFilter) => {
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const selected: FilterableAnime =
    group.seasons.find((s) => s.id === selectedId) ??
    pickDefaultSeason(group.seasons, status);
  // A season without a real poster shows the placeholder, not another season's
  const posterUrl = toRealPosterUrl(selected.posterUrl);
  return { selected, posterUrl, select: setSelectedId };
};
