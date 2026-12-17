import type {
  AnimeSort,
  AnimeStatus,
  StatusFilter,
  TableSettings,
} from "@/types/anime";

export const ANIME_STATUSES = [
  "AIRING",
  "COMPLETED",
  "UPCOMING",
] as const satisfies readonly AnimeStatus[];

export const VIEW_MODES = ["TABLE", "GRID"] as const;

/** Status tab selected when the app opens */
export const DEFAULT_STATUS_FILTER: StatusFilter = "AIRING";

export const ANIME_SORTS = ["title", "updated"] as const satisfies readonly AnimeSort[];

export const DEFAULT_SORT: AnimeSort = "title";

export const SORT_OPTIONS: { value: AnimeSort; label: string }[] = [
  { value: "title", label: "Title" },
  { value: "updated", label: "Recently updated" },
];

/** Anime loaded per page of the list */
export const ANIME_PAGE_SIZE = 25;

export const DEFAULT_TABLE_SETTINGS: TableSettings = {
  viewMode: "TABLE",
  showOriginalTitle: true,
  showPosterInTableRow: false,
};

/** Label and colors of each status, in display order */
export const ANIME_STATUS_CONFIG: Record<
  AnimeStatus,
  { label: string; dotClass: string; badgeClass: string }
> = {
  AIRING: {
    label: "Airing",
    dotClass: "bg-emerald-500",
    badgeClass:
      "bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 border-emerald-500/20",
  },
  COMPLETED: {
    label: "Completed",
    dotClass: "bg-blue-500",
    badgeClass:
      "bg-blue-500/10 text-blue-600 dark:text-blue-400 border-blue-500/20",
  },
  UPCOMING: {
    label: "Upcoming",
    dotClass: "bg-amber-500",
    badgeClass:
      "bg-amber-500/10 text-amber-600 dark:text-amber-400 border-amber-500/20",
  },
};

export const ANIME_STATUS_OPTIONS = ANIME_STATUSES.map((value) => ({
  value,
  label: ANIME_STATUS_CONFIG[value].label,
}));

/** Only two tabs: everything, and anime with a season airing now */
export const STATUS_FILTER_TABS: { value: StatusFilter; label: string }[] = [
  { value: "ALL", label: "All" },
  { value: "AIRING", label: "Watching" },
];
