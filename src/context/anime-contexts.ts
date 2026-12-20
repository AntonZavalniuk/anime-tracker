"use client";

import { createContext, useContext } from "react";
import type {
  AnimeCounts,
  AnimeSort,
  FilterableAnime,
  StatusFilter,
  UpdateAnimeInput,
  ViewMode,
} from "@/types/anime";
import {
  useEpisodeSaveStatusFromStore,
  type EpisodeSaveStatusStore,
} from "@/context/episode-save-status";

/*
 * State is split into separate contexts so that a change in one part (e.g.
 * the list after an episode click) does not re-render consumers of another
 * part (e.g. the toolbar or the table settings dialog).
 */

export type AnimeListContextValue = {
  animeList: FilterableAnime[];
  hasMore: boolean;
  isLoading: boolean;
  isLoadingMore: boolean;
};

/** Changes only on filter switch or add/delete/status change, not per episode click. */
export type AnimeFilterContextValue = {
  status: StatusFilter;
  searchQuery: string;
  sort: AnimeSort;
  statusCounts: AnimeCounts;
  totalCount: number;
};

/** All functions have a stable identity for the lifetime of the provider. */
export type AnimeActionsContextValue = {
  loadMore: () => Promise<void>;
  refreshList: () => Promise<void>;
  setStatus: (status: StatusFilter) => void;
  /** Already-debounced search query */
  setSearchQuery: (query: string) => void;
  setSort: (sort: AnimeSort) => void;
  addAnime: (input: UpdateAnimeInput) => Promise<void>;
  updateAnime: (id: string, input: UpdateAnimeInput) => Promise<void>;
  deleteAnime: (id: string) => Promise<void>;
  updateEpisode: (id: string, episode: number) => void;
};

export type TableSettingsContextValue = {
  viewMode: ViewMode;
  setViewMode: (mode: ViewMode) => void;
  showOriginalTitle: boolean;
  setShowOriginalTitle: (show: boolean) => void;
  showPosterInTableRow: boolean;
  setShowPosterInTableRow: (show: boolean) => void;
};

export const AnimeListContext = createContext<AnimeListContextValue | null>(
  null,
);
export const AnimeFilterContext = createContext<AnimeFilterContextValue | null>(
  null,
);
export const AnimeActionsContext =
  createContext<AnimeActionsContextValue | null>(null);
export const TableSettingsContext =
  createContext<TableSettingsContextValue | null>(null);
export const EpisodeSaveStatusContext =
  createContext<EpisodeSaveStatusStore | null>(null);

const useRequiredContext = <T,>(
  context: React.Context<T | null>,
  hookName: string,
): T => {
  const value = useContext(context);
  if (!value) {
    throw new Error(`${hookName} must be used within an AnimeProvider`);
  }
  return value;
};

export const useAnimeList = () =>
  useRequiredContext(AnimeListContext, "useAnimeList");

export const useAnimeFilter = () =>
  useRequiredContext(AnimeFilterContext, "useAnimeFilter");

export const useAnimeActions = () =>
  useRequiredContext(AnimeActionsContext, "useAnimeActions");

export const useTableSettings = () =>
  useRequiredContext(TableSettingsContext, "useTableSettings");

/** Save status of the latest episode change for one anime. */
export const useEpisodeSaveStatus = (id: string) =>
  useEpisodeSaveStatusFromStore(
    useRequiredContext(EpisodeSaveStatusContext, "useEpisodeSaveStatus"),
    id,
  );
