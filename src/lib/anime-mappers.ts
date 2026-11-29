import type {
  FilterableAnime,
  ImportAnimeInput,
  TableSettings,
} from "@/types/anime";

/** Picks the fields the UI uses from a database row (drops userId, timestamps). */
export const toFilterableAnime = (row: FilterableAnime): FilterableAnime => ({
  id: row.id,
  title: row.title,
  originalTitle: row.originalTitle,
  season: row.season,
  episode: row.episode,
  episodes: row.episodes,
  status: row.status,
  posterUrl: row.posterUrl,
});

/** Moves the anime with `id` to the start of the list (no-op if absent). */
export const moveToFront = <T extends { id: string }>(
  items: T[],
  id: string,
): T[] => {
  const index = items.findIndex((item) => item.id === id);
  if (index <= 0) return items;
  return [items[index], ...items.slice(0, index), ...items.slice(index + 1)];
};

/** Export format: everything needed to import the anime again, without ids. */
export const toExportedAnime = (
  row: FilterableAnime,
): Required<ImportAnimeInput> => ({
  title: row.title,
  originalTitle: row.originalTitle,
  posterUrl: row.posterUrl,
  season: row.season,
  episode: row.episode,
  episodes: row.episodes,
  status: row.status,
});

export const toTableSettings = (row: TableSettings): TableSettings => ({
  viewMode: row.viewMode,
  showOriginalTitle: row.showOriginalTitle,
  showPosterInTableRow: row.showPosterInTableRow,
});
