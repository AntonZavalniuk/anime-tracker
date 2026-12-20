import type {
  AnimeSort,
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
  note: row.note,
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

/**
 * Puts `item` where the server's ordering would place it among the loaded
 * `items` ("updated": first; "title": by title, then id). An existing entry
 * with the same id is replaced. When the item sorts after every loaded item
 * and more pages exist, it belongs to a page that isn't loaded yet, so it is
 * left out (loadMore will bring it in).
 */
export const placeBySort = <T extends { id: string; title: string }>(
  items: T[],
  item: T,
  sort: AnimeSort,
  hasMore: boolean,
): T[] => {
  const rest = items.filter((i) => i.id !== item.id);
  if (sort === "updated") return [item, ...rest];

  const index = rest.findIndex(
    (i) =>
      item.title.localeCompare(i.title) < 0 ||
      (item.title.localeCompare(i.title) === 0 && item.id < i.id),
  );
  if (index === -1) return hasMore ? rest : [...rest, item];
  return [...rest.slice(0, index), item, ...rest.slice(index)];
};

/** Export format: everything needed to import the anime again, without ids. */
export const toExportedAnime = (
  row: FilterableAnime,
): Required<ImportAnimeInput> => ({
  title: row.title,
  originalTitle: row.originalTitle,
  posterUrl: row.posterUrl,
  note: row.note,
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
