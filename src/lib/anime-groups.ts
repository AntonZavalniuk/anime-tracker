import type {
  AnimeCounts,
  AnimeGroup,
  AnimeSort,
  AnimeStatus,
  FilterableAnime,
  StatusFilter,
} from "@/types/anime";

/** Seasons of one anime share a title; case and edge spaces don't matter. */
export const animeGroupKey = (title: string) => title.trim().toLowerCase();

const bySeason = (a: FilterableAnime, b: FilterableAnime) =>
  a.season - b.season || a.id.localeCompare(b.id);

/**
 * Groups a flat list into one entry per anime, in order of first appearance.
 * Seasons inside a group are sorted ascending.
 */
export const groupAnimeBySeries = (items: FilterableAnime[]): AnimeGroup[] => {
  const groups = new Map<string, FilterableAnime[]>();
  for (const item of items) {
    const key = animeGroupKey(item.title);
    const seasons = groups.get(key);
    if (seasons) seasons.push(item);
    else groups.set(key, [item]);
  }
  return [...groups].map(([key, seasons]) => {
    const sorted = seasons.length > 1 ? [...seasons].sort(bySeason) : seasons;
    return { key, seasons: sorted };
  });
};

/** True when the group has a season that belongs on the given status tab. */
export const groupMatchesStatus = (
  seasons: FilterableAnime[],
  status: StatusFilter,
) => status === "ALL" || seasons.some((s) => s.status === status);

/**
 * The season a group shows first: among the seasons on the current tab,
 * the airing one, otherwise the latest.
 */
export const pickDefaultSeason = (
  seasons: FilterableAnime[],
  status: StatusFilter,
): FilterableAnime => {
  const onTab =
    status === "ALL" ? seasons : seasons.filter((s) => s.status === status);
  const candidates = onTab.length > 0 ? onTab : seasons;
  const airing = candidates.filter((s) => s.status === "AIRING");
  const pool = airing.length > 0 ? airing : candidates;
  return pool.reduce((best, s) => (s.season >= best.season ? s : best));
};

/**
 * Removes every season of `key` from the list unless the group still has a
 * season on the current tab (a group never stays on a tab it doesn't match).
 */
export const pruneGroupIfNotOnTab = <
  T extends { title: string; status: AnimeStatus },
>(
  items: T[],
  key: string,
  status: StatusFilter,
): T[] => {
  if (status === "ALL") return items;
  const inGroup = items.filter((i) => animeGroupKey(i.title) === key);
  if (inGroup.length === 0 || inGroup.some((i) => i.status === status)) {
    return items;
  }
  return items.filter((i) => animeGroupKey(i.title) !== key);
};

/** A season row as stored; `updatedAt` only drives the "updated" sort. */
export type GroupableAnime = FilterableAnime & { updatedAt: unknown };

type PageOptions = {
  status: StatusFilter;
  /** Lower-cased, trimmed search text; empty means no search */
  query: string;
  sort: AnimeSort;
  offset: number;
  limit: number;
};

type GroupEntry = {
  key: string;
  seasons: GroupableAnime[];
  title: string;
  updatedAt: string;
};

const buildEntries = (rows: GroupableAnime[]): GroupEntry[] => {
  const map = new Map<string, GroupableAnime[]>();
  for (const row of rows) {
    const key = animeGroupKey(row.title);
    const seasons = map.get(key);
    if (seasons) seasons.push(row);
    else map.set(key, [row]);
  }
  return [...map].map(([key, seasons]) => {
    seasons.sort(bySeason);
    return {
      key,
      seasons,
      title: seasons[0].title,
      updatedAt: seasons.reduce((max, s) => {
        const value = String(s.updatedAt);
        return value > max ? value : max;
      }, ""),
    };
  });
};

const matchesQuery = (row: FilterableAnime, query: string) =>
  row.title.toLowerCase().includes(query) ||
  (row.originalTitle?.toLowerCase().includes(query) ?? false) ||
  (row.note?.toLowerCase().includes(query) ?? false);

/**
 * One page of the list, counted in anime (groups), not seasons. A group is
 * on the page when any of its seasons matches the status and the search, and
 * it comes with all its seasons so they never split across pages.
 * Returns the seasons flat, in group order.
 */
export const selectGroupPage = (
  rows: GroupableAnime[],
  { status, query, sort, offset, limit }: PageOptions,
): { rows: GroupableAnime[]; hasMore: boolean } => {
  const matching = buildEntries(rows).filter((entry) =>
    entry.seasons.some(
      (s) =>
        (status === "ALL" || s.status === status) &&
        (!query || matchesQuery(s, query)),
    ),
  );

  matching.sort((a, b) =>
    sort === "updated"
      ? b.updatedAt.localeCompare(a.updatedAt) || a.key.localeCompare(b.key)
      : a.title.localeCompare(b.title) || a.key.localeCompare(b.key),
  );

  const page = matching.slice(offset, offset + limit);
  return {
    rows: page.flatMap((entry) => entry.seasons),
    hasMore: matching.length > offset + limit,
  };
};

/** Tab counters: number of anime (groups) that have a season in each status. */
export const countGroups = (rows: FilterableAnime[]): AnimeCounts => {
  const counts: AnimeCounts = { ALL: 0, AIRING: 0, COMPLETED: 0, UPCOMING: 0 };
  const statusesByKey = new Map<string, Set<AnimeStatus>>();

  for (const row of rows) {
    const key = animeGroupKey(row.title);
    const statuses = statusesByKey.get(key);
    if (statuses) statuses.add(row.status);
    else statusesByKey.set(key, new Set([row.status]));
  }

  for (const statuses of statusesByKey.values()) {
    counts.ALL += 1;
    for (const status of statuses) counts[status] += 1;
  }
  return counts;
};

/** Same seasons, same objects: lets memoized rows skip unrelated updates. */
export const sameSeasons = (a: AnimeGroup, b: AnimeGroup) =>
  a.key === b.key &&
  a.seasons.length === b.seasons.length &&
  a.seasons.every((season, i) => season === b.seasons[i]);
