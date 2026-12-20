"use client";

import { useMemo, type ReactNode } from "react";
import type {
  AnimeBatchResult,
  AnimeCounts,
  TableSettings,
} from "@/types/anime";
import {
  AnimeActionsContext,
  AnimeFilterContext,
  AnimeListContext,
  EpisodeSaveStatusContext,
  TableSettingsContext,
  type AnimeActionsContextValue,
  type AnimeFilterContextValue,
  type AnimeListContextValue,
} from "@/context/anime-contexts";
import { useAnimeListLoader } from "@/hooks/use-anime-list-loader";
import { useAnimeMutations } from "@/hooks/use-anime-mutations";
import { useListUrlState } from "@/hooks/use-list-url-state";
import { useTableSettingsState } from "@/hooks/use-table-settings-state";
import type { ListUrlState } from "@/lib/list-url-state";

// The consumer hooks live next to the contexts; they are re-exported so
// components keep importing everything from "@/context/anime-context".
export {
  useAnimeActions,
  useAnimeFilter,
  useAnimeList,
  useEpisodeSaveStatus,
  useTableSettings,
} from "@/context/anime-contexts";

interface AnimeProviderProps {
  children: ReactNode;
  initialBatch: AnimeBatchResult;
  initialCounts: AnimeCounts;
  /** Filters the server used for `initialBatch` */
  initialListState: ListUrlState;
  initialTableSettings: TableSettings;
}

/**
 * Wires the pieces together: filters from the URL, the loaded list, the
 * mutations and the table settings, and publishes them through separate
 * contexts so a change in one does not re-render consumers of another.
 */
export const AnimeProvider = ({
  children,
  initialBatch,
  initialCounts,
  initialListState,
  initialTableSettings,
}: AnimeProviderProps) => {
  const { status, searchQuery, sort, setStatus, setSort, setSearchQuery } =
    useListUrlState();

  const {
    items,
    setItems,
    hasMore,
    counts,
    setCounts,
    isLoading,
    isLoadingMore,
    latest,
    loadMore,
    refreshList,
  } = useAnimeListLoader({
    initialBatch,
    initialCounts,
    initialListState,
    status,
    searchQuery,
    sort,
  });

  const {
    optimisticItems,
    episodeSaveStatus,
    addAnime,
    updateAnime,
    deleteAnime,
    updateEpisode,
  } = useAnimeMutations({
    items,
    setItems,
    setCounts,
    hasMore,
    status,
    sort,
    latest,
  });

  const tableSettingsValue = useTableSettingsState(initialTableSettings);

  const listValue = useMemo<AnimeListContextValue>(
    () => ({
      animeList: optimisticItems,
      hasMore,
      isLoading,
      isLoadingMore,
    }),
    [optimisticItems, hasMore, isLoading, isLoadingMore],
  );

  const filterValue = useMemo<AnimeFilterContextValue>(
    () => ({
      status,
      searchQuery,
      sort,
      statusCounts: counts,
      totalCount: counts.ALL,
    }),
    [status, searchQuery, sort, counts],
  );

  const actionsValue = useMemo<AnimeActionsContextValue>(
    () => ({
      loadMore,
      refreshList,
      setStatus,
      setSearchQuery,
      setSort,
      addAnime,
      updateAnime,
      deleteAnime,
      updateEpisode,
    }),
    [
      loadMore,
      refreshList,
      setStatus,
      setSearchQuery,
      setSort,
      addAnime,
      updateAnime,
      deleteAnime,
      updateEpisode,
    ],
  );

  return (
    <AnimeActionsContext.Provider value={actionsValue}>
      <TableSettingsContext.Provider value={tableSettingsValue}>
        <EpisodeSaveStatusContext.Provider value={episodeSaveStatus}>
          <AnimeFilterContext.Provider value={filterValue}>
            <AnimeListContext.Provider value={listValue}>
              {children}
            </AnimeListContext.Provider>
          </AnimeFilterContext.Provider>
        </EpisodeSaveStatusContext.Provider>
      </TableSettingsContext.Provider>
    </AnimeActionsContext.Provider>
  );
};
