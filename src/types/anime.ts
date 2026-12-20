import type { Models } from "@/prisma/contract";

export type AnimeStatus = Models.public_Anime["status"];

/** A status tab: one status or every anime */
export type StatusFilter = AnimeStatus | "ALL";

/** List order: alphabetical, or most recently changed first */
export type AnimeSort = "title" | "updated";

export type ViewMode = Models.public_TableSettings["viewMode"];

/** The anime fields the UI works with */
export type FilterableAnime = {
  id: string;
  title: string;
  originalTitle: string | null;
  season: number;
  episode: number;
  episodes: number;
  status: AnimeStatus;
  posterUrl: string | null;
  /** Personal short note (what to remember about the show) */
  note: string | null;
};

/** All seasons of one anime (same title), seasons ascending */
export type AnimeGroup = {
  /** Normalized title shared by the seasons */
  key: string;
  seasons: FilterableAnime[];
};

export type AnimeCounts =Record<StatusFilter, number>;

export type GetAnimeBatchParams = {
  offset?: number;
  limit?: number;
  status?: StatusFilter;
  query?: string;
  sort?: AnimeSort;
};

export type AnimeBatchResult = {
  items: FilterableAnime[];
  nextOffset: number | null;
  hasMore: boolean;
};

export type UpdateAnimeInput = {
  id?: string;
  title: string;
  originalTitle: string | null;
  posterUrl?: string | null;
  /** Always sent, so an update can't wipe the note by leaving it out */
  note: string | null;
  season: number;
  episode: number;
  episodes: number;
  status: AnimeStatus;
};

export type ImportAnimeInput = {
  title: string;
  originalTitle?: string | null;
  posterUrl?: string | null;
  note?: string | null;
  season?: number;
  episode?: number;
  episodes?: number;
  status?: AnimeStatus;
};

export type TableSettings = {
  viewMode: ViewMode;
  showOriginalTitle: boolean;
  showPosterInTableRow: boolean;
};

export type UpdateTableSettingsInput = Partial<TableSettings>;
