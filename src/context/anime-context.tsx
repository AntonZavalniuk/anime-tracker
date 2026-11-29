"use client";

import {
  createContext,
  useContext,
  useState,
  useTransition,
  useOptimistic,
  useEffect,
  useRef,
  useCallback,
  useMemo,
  type ReactNode,
} from "react";
import { createId } from "@paralleldrive/cuid2";
import type {
  AnimeStatus,
  FilterableAnime,
  AnimeCounts,
  AnimeBatchResult,
  UpdateAnimeInput,
} from "@/actions/anime";
import {
  addNewAnime,
  updateAnime,
  deleteAnime,
  updateAnimeEpisode,
} from "@/actions/anime";
import type { ViewMode } from "@/actions/table-settings";
import { updateTableSettings } from "@/actions/table-settings";
import { fetchAnimeBatch, fetchAnimeCounts } from "@/lib/anime-api";
import { toast } from "@/lib/toast";
import { getErrorMessage } from "@/lib/errors";
import { unwrapActionResult } from "@/lib/action-result";
import {
  createEpisodeSaveStatusStore,
  useEpisodeSaveStatusFromStore,
  type EpisodeSaveStatusStore,
} from "@/context/episode-save-status";

export type StatusFilter = AnimeStatus | "ALL";

const PAGE_SIZE = 25;
const EPISODE_SAVE_DEBOUNCE_MS = 500;
const EPISODE_SAVED_INDICATOR_MS = 1500;

type OptimisticAction =
  | { type: "ADD"; payload: FilterableAnime }
  | { type: "UPDATE"; payload: FilterableAnime }
  | { type: "DELETE"; payload: { id: string } };

type TableSettingsInput = Parameters<typeof updateTableSettings>[0];

/*
 * State is split into three contexts so that a change in one part (e.g. the
 * list after an episode click) does not re-render consumers of another part
 * (e.g. the toolbar or the table settings dialog).
 */

type AnimeListContextValue = {
  animeList: FilterableAnime[];
  hasMore: boolean;
  isLoading: boolean;
  isLoadingMore: boolean;
};

/** Changes only on filter switch or add/delete/status change, not per episode click. */
type AnimeFilterContextValue = {
  status: StatusFilter;
  statusCounts: AnimeCounts;
  totalCount: number;
};

/** All functions have a stable identity for the lifetime of the provider. */
type AnimeActionsContextValue = {
  loadMore: () => Promise<void>;
  refreshList: () => Promise<void>;
  setStatus: (status: StatusFilter) => void;
  /** Already-debounced search query */
  setSearchQuery: (query: string) => void;
  addAnime: (input: UpdateAnimeInput) => Promise<void>;
  updateAnime: (id: string, input: UpdateAnimeInput) => Promise<void>;
  deleteAnime: (id: string) => Promise<void>;
  updateEpisode: (id: string, episode: number) => void;
};

type TableSettingsContextValue = {
  viewMode: ViewMode;
  setViewMode: (mode: ViewMode) => void;
  showOriginalTitle: boolean;
  setShowOriginalTitle: (show: boolean) => void;
  showPosterInTableRow: boolean;
  setShowPosterInTableRow: (show: boolean) => void;
};

const AnimeListContext = createContext<AnimeListContextValue | null>(null);
const AnimeFilterContext = createContext<AnimeFilterContextValue | null>(null);
const AnimeActionsContext = createContext<AnimeActionsContextValue | null>(
  null,
);
const TableSettingsContext = createContext<TableSettingsContextValue | null>(
  null,
);
const EpisodeSaveStatusContext = createContext<EpisodeSaveStatusStore | null>(
  null,
);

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

interface AnimeProviderProps {
  children: ReactNode;
  initialBatch: AnimeBatchResult;
  initialCounts: AnimeCounts;
  initialTableSettings: {
    viewMode: ViewMode;
    showOriginalTitle: boolean;
    showPosterInTableRow: boolean;
  };
}

export const AnimeProvider = ({
  children,
  initialBatch,
  initialCounts,
  initialTableSettings,
}: AnimeProviderProps) => {
  const [items, setItems] = useState<FilterableAnime[]>(initialBatch.items);
  const [hasMore, setHasMore] = useState<boolean>(initialBatch.hasMore);
  const [nextOffset, setNextOffset] = useState<number | null>(
    initialBatch.nextOffset,
  );

  const [status, setStatus] = useState<StatusFilter>("AIRING");
  const [searchQuery, setSearchQuery] = useState("");

  const [counts, setCounts] = useState<AnimeCounts>(initialCounts);
  const [viewMode, setViewModeState] = useState<ViewMode>(
    initialTableSettings.viewMode,
  );
  const [showOriginalTitle, setShowOriginalTitleState] = useState<boolean>(
    initialTableSettings.showOriginalTitle,
  );
  const [showPosterInTableRow, setShowPosterInTableRowState] =
    useState<boolean>(initialTableSettings.showPosterInTableRow);

  const [isLoading, setIsLoading] = useState(false);
  const [isLoadingMore, setIsLoadingMore] = useState(false);
  const [, startActionTransition] = useTransition();

  const [episodeSaveStatus] = useState(createEpisodeSaveStatusStore);

  // Optimistic updates for anime list
  const [optimisticItems, setOptimisticItems] = useOptimistic(
    items,
    (currentItems, action: OptimisticAction) => {
      switch (action.type) {
        case "ADD": {
          if (status !== "ALL" && action.payload.status !== status) {
            return currentItems;
          }
          if (currentItems.some((item) => item.id === action.payload.id)) {
            return currentItems;
          }
          return [action.payload, ...currentItems];
        }
        case "UPDATE": {
          if (status !== "ALL" && action.payload.status !== status) {
            return currentItems.filter((item) => item.id !== action.payload.id);
          }
          return currentItems.map((item) =>
            item.id === action.payload.id
              ? { ...item, ...action.payload }
              : item,
          );
        }
        case "DELETE":
          return currentItems.filter((item) => item.id !== action.payload.id);
        default:
          return currentItems;
      }
    },
  );

  // Optimistic updates for counts
  const [optimisticCounts, setOptimisticCounts] = useOptimistic(
    counts,
    (currentCounts, action: OptimisticAction) => {
      switch (action.type) {
        case "ADD": {
          if (items.some((item) => item.id === action.payload.id)) {
            return currentCounts;
          }
          const s = action.payload.status;
          return {
            ...currentCounts,
            ALL: currentCounts.ALL + 1,
            [s]: currentCounts[s] + 1,
          };
        }
        case "DELETE": {
          const item = items.find((i) => i.id === action.payload.id);
          if (!item) {
            return currentCounts;
          }
          return {
            ...currentCounts,
            ALL: Math.max(0, currentCounts.ALL - 1),
            [item.status]: Math.max(0, currentCounts[item.status] - 1),
          };
        }
        case "UPDATE": {
          const prev = items.find((i) => i.id === action.payload.id);
          if (!prev || prev.status === action.payload.status) {
            return currentCounts;
          }
          return {
            ...currentCounts,
            [prev.status]: Math.max(0, currentCounts[prev.status] - 1),
            [action.payload.status]: currentCounts[action.payload.status] + 1,
          };
        }
        default:
          return currentCounts;
      }
    },
  );

  // Latest state for callbacks that must keep a stable identity
  const latest = useRef({ items, status, searchQuery, hasMore, nextOffset });
  useEffect(() => {
    latest.current = { items, status, searchQuery, hasMore, nextOffset };
  }, [items, status, searchQuery, hasMore, nextOffset]);

  // Track initial render to skip re-fetching what was already provided via initialBatch
  const isFirstMount = useRef(true);

  // Incremented whenever the list is replaced (filter change / refresh).
  // Responses that belong to an older list are ignored, and the previous
  // list request is aborted.
  const listRequestIdRef = useRef(0);
  const listAbortRef = useRef<AbortController | null>(null);
  const isLoadingMoreRef = useRef(false);

  const startListRequest = useCallback(() => {
    listAbortRef.current?.abort();
    const controller = new AbortController();
    listAbortRef.current = controller;
    return { requestId: ++listRequestIdRef.current, signal: controller.signal };
  }, []);

  // Runs an action inside a transition (so optimistic state is shown) and
  // resolves only once the server has answered, so callers can await it.
  const runActionTransition = useCallback(
    <T,>(action: () => Promise<T>) =>
      new Promise<T>((resolve, reject) => {
        startActionTransition(async () => {
          try {
            resolve(await action());
          } catch (error) {
            reject(error);
          }
        });
      }),
    [],
  );

  // Refs for debouncing episode updates per anime
  const episodeDebounceTimers = useRef<Map<string, NodeJS.Timeout>>(new Map());
  const savedIndicatorTimers = useRef<Map<string, NodeJS.Timeout>>(new Map());
  const latestEpisodeRef = useRef<Map<string, number>>(new Map());
  const originalEpisodesRef = useRef<Map<string, number>>(new Map());

  // Cleanup pending timers and requests on unmount
  useEffect(() => {
    const debounceTimers = episodeDebounceTimers.current;
    const indicatorTimers = savedIndicatorTimers.current;
    return () => {
      debounceTimers.forEach((timer) => clearTimeout(timer));
      debounceTimers.clear();
      indicatorTimers.forEach((timer) => clearTimeout(timer));
      indicatorTimers.clear();
      listAbortRef.current?.abort();
    };
  }, []);

  // Refetch batch when status or search query changes
  useEffect(() => {
    if (isFirstMount.current) {
      isFirstMount.current = false;
      return;
    }

    const { requestId, signal } = startListRequest();
    setIsLoading(true);

    fetchAnimeBatch(
      { offset: 0, limit: PAGE_SIZE, status, query: searchQuery },
      signal,
    )
      .then((res) => {
        if (requestId !== listRequestIdRef.current) return;
        setItems(res.items);
        setHasMore(res.hasMore);
        setNextOffset(res.nextOffset);
      })
      .catch((err) => {
        if (requestId !== listRequestIdRef.current) return;
        toast.error(getErrorMessage(err, "Failed to load your anime list."));
      })
      .finally(() => {
        if (requestId === listRequestIdRef.current) {
          setIsLoading(false);
        }
      });
  }, [status, searchQuery, startListRequest]);

  // Infinite scroll loader
  const loadMore = useCallback(async () => {
    const { hasMore, nextOffset, items, status, searchQuery } = latest.current;
    if (!hasMore || isLoadingMoreRef.current) return;

    // Remember which list this page belongs to; if the filter changes while
    // it loads, the page must not be appended to the new list.
    const requestId = listRequestIdRef.current;
    const signal = listAbortRef.current?.signal;
    isLoadingMoreRef.current = true;
    setIsLoadingMore(true);
    try {
      const res = await fetchAnimeBatch(
        {
          offset: nextOffset ?? items.length,
          limit: PAGE_SIZE,
          status,
          query: searchQuery,
        },
        signal,
      );

      if (requestId !== listRequestIdRef.current) return;

      setItems((prev) => {
        const existingIds = new Set(prev.map((i) => i.id));
        const newItems = res.items.filter((i) => !existingIds.has(i.id));
        return [...prev, ...newItems];
      });
      setHasMore(res.hasMore);
      setNextOffset(res.nextOffset);
    } catch (err) {
      if (requestId === listRequestIdRef.current) {
        toast.error(getErrorMessage(err, "Failed to load more anime."));
      }
    } finally {
      isLoadingMoreRef.current = false;
      setIsLoadingMore(false);
    }
  }, []);

  // Refresh entire list
  const refreshList = useCallback(async () => {
    const { status, searchQuery } = latest.current;
    const { requestId, signal } = startListRequest();
    setIsLoading(true);
    try {
      const [batch, newCounts] = await Promise.all([
        fetchAnimeBatch(
          { offset: 0, limit: PAGE_SIZE, status, query: searchQuery },
          signal,
        ),
        fetchAnimeCounts(signal),
      ]);
      setCounts(newCounts);
      if (requestId !== listRequestIdRef.current) return;
      setItems(batch.items);
      setHasMore(batch.hasMore);
      setNextOffset(batch.nextOffset);
    } catch (err) {
      // Superseded by a newer list request (e.g. filter change): not an error
      if (requestId !== listRequestIdRef.current) return;
      throw err;
    } finally {
      if (requestId === listRequestIdRef.current) {
        setIsLoading(false);
      }
    }
  }, [startListRequest]);

  // Persists a table setting; the UI already shows the new value
  const saveTableSettings = useCallback((input: TableSettingsInput) => {
    startActionTransition(async () => {
      try {
        await unwrapActionResult(updateTableSettings(input));
      } catch (err) {
        toast.error(getErrorMessage(err, "Failed to save table settings."));
      }
    });
  }, []);

  const setViewMode = useCallback(
    (mode: ViewMode) => {
      setViewModeState(mode);
      saveTableSettings({ viewMode: mode });
    },
    [saveTableSettings],
  );

  const setShowOriginalTitle = useCallback(
    (show: boolean) => {
      setShowOriginalTitleState(show);
      saveTableSettings({ showOriginalTitle: show });
    },
    [saveTableSettings],
  );

  const setShowPosterInTableRow = useCallback(
    (show: boolean) => {
      setShowPosterInTableRowState(show);
      saveTableSettings({ showPosterInTableRow: show });
    },
    [saveTableSettings],
  );

  // Action: Add Anime.
  // Resolves after the server confirms and rejects on failure, so the dialog
  // can stay open (with the user's input) when something goes wrong.
  const handleAddAnime = useCallback(
    async (input: UpdateAnimeInput) => {
      const newId = input.id || createId();
      const optimisticItem: FilterableAnime = {
        id: newId,
        title: input.title,
        originalTitle: input.originalTitle,
        season: input.season,
        episode: input.episode,
        episodes: input.episodes,
        status: input.status,
        posterUrl: input.posterUrl ?? null,
      };

      await runActionTransition(async () => {
        setOptimisticItems({ type: "ADD", payload: optimisticItem });
        setOptimisticCounts({ type: "ADD", payload: optimisticItem });

        const created = await toast.promise(
          unwrapActionResult(addNewAnime({ ...input, id: newId })),
          {
            loading: "Adding anime...",
            success: (res) => `"${res.title}" has been added to your list.`,
            error: (err) => getErrorMessage(err),
          },
        );

        const currentStatus = latest.current.status;
        setItems((prev) => {
          if (currentStatus !== "ALL" && created.status !== currentStatus) {
            return prev.filter((i) => i.id !== newId);
          }
          return [created, ...prev.filter((i) => i.id !== newId)];
        });
        setCounts((prev) => ({
          ...prev,
          ALL: prev.ALL + 1,
          [created.status]: prev[created.status] + 1,
        }));
      });
    },
    [runActionTransition, setOptimisticItems, setOptimisticCounts],
  );

  // Clears a pending debounced episode save, e.g. before a full update/delete
  const cancelPendingEpisodeSave = useCallback(
    (id: string) => {
      const pendingTimer = episodeDebounceTimers.current.get(id);
      if (pendingTimer) {
        clearTimeout(pendingTimer);
        episodeDebounceTimers.current.delete(id);
        latestEpisodeRef.current.delete(id);
        originalEpisodesRef.current.delete(id);
        episodeSaveStatus.set(id, undefined);
      }
    },
    [episodeSaveStatus],
  );

  // Action: Update Anime (resolves after the server confirms, rejects on failure)
  const handleUpdateAnime = useCallback(
    async (id: string, input: UpdateAnimeInput) => {
      cancelPendingEpisodeSave(id);
      const optimisticItem: FilterableAnime = {
        id,
        title: input.title,
        originalTitle: input.originalTitle,
        season: input.season,
        episode: input.episode,
        episodes: input.episodes,
        status: input.status,
        posterUrl: input.posterUrl ?? null,
      };

      const prevItem = latest.current.items.find((i) => i.id === id);

      await runActionTransition(async () => {
        setOptimisticItems({ type: "UPDATE", payload: optimisticItem });
        setOptimisticCounts({ type: "UPDATE", payload: optimisticItem });

        const updated = await toast.promise(
          unwrapActionResult(updateAnime(id, input)),
          {
            loading: "Updating anime...",
            success: (res) => `"${res.title}" has been updated in your list.`,
            error: (err) => getErrorMessage(err),
          },
        );

        const currentStatus = latest.current.status;
        setItems((prev) => {
          if (currentStatus !== "ALL" && updated.status !== currentStatus) {
            return prev.filter((i) => i.id !== id);
          }
          return prev.map((i) => (i.id === id ? updated : i));
        });

        if (prevItem && prevItem.status !== updated.status) {
          setCounts((prev) => ({
            ...prev,
            [prevItem.status]: Math.max(0, prev[prevItem.status] - 1),
            [updated.status]: prev[updated.status] + 1,
          }));
        }
      });
    },
    [
      runActionTransition,
      cancelPendingEpisodeSave,
      setOptimisticItems,
      setOptimisticCounts,
    ],
  );

  // Action: Delete Anime (resolves after the server confirms, rejects on failure)
  const handleDeleteAnime = useCallback(
    async (id: string) => {
      cancelPendingEpisodeSave(id);

      await runActionTransition(async () => {
        setOptimisticItems({ type: "DELETE", payload: { id } });
        setOptimisticCounts({ type: "DELETE", payload: { id } });

        const deleted = await toast.promise(
          unwrapActionResult(deleteAnime(id)),
          {
            loading: "Deleting anime...",
            success: (res) =>
              `"${res.title}" has been deleted from your list.`,
            error: (err) => getErrorMessage(err),
          },
        );

        setItems((prev) => prev.filter((i) => i.id !== id));
        setCounts((prev) => ({
          ...prev,
          ALL: Math.max(0, prev.ALL - 1),
          [deleted.status]: Math.max(0, prev[deleted.status] - 1),
        }));
      });
    },
    [
      runActionTransition,
      cancelPendingEpisodeSave,
      setOptimisticItems,
      setOptimisticCounts,
    ],
  );

  // Action: Update Episode with Debounce.
  // Progress is shown on the stepper itself (pending → saved) instead of a
  // toast per click; only failures produce a toast.
  const handleUpdateEpisode = useCallback(
    (id: string, newEpisode: number) => {
      // 1. Remember original episode for rollback on failure
      if (!originalEpisodesRef.current.has(id)) {
        const currentItem = latest.current.items.find((i) => i.id === id);
        if (currentItem) {
          originalEpisodesRef.current.set(id, currentItem.episode);
        }
      }

      // 2. Track latest requested episode and show it as "saving"
      latestEpisodeRef.current.set(id, newEpisode);
      clearTimeout(savedIndicatorTimers.current.get(id));
      savedIndicatorTimers.current.delete(id);
      episodeSaveStatus.set(id, "pending");

      // 3. Update local state immediately for instant responsive UI
      setItems((prev) =>
        prev.map((i) => (i.id === id ? { ...i, episode: newEpisode } : i)),
      );

      // 4. Clear existing debounce timer for this anime
      clearTimeout(episodeDebounceTimers.current.get(id));

      // 5. Schedule backend update after user stops clicking
      const timer = setTimeout(() => {
        episodeDebounceTimers.current.delete(id);
        const targetEpisode = latestEpisodeRef.current.get(id);
        if (targetEpisode === undefined) {
          episodeSaveStatus.set(id, undefined);
          return;
        }

        // If returned to original episode, no backend update needed
        const originalEpisode = originalEpisodesRef.current.get(id);
        if (originalEpisode !== undefined && targetEpisode === originalEpisode) {
          latestEpisodeRef.current.delete(id);
          originalEpisodesRef.current.delete(id);
          episodeSaveStatus.set(id, undefined);
          return;
        }

        startActionTransition(async () => {
          try {
            await unwrapActionResult(updateAnimeEpisode(id, targetEpisode));

            // A newer click may already be waiting; it will report its own status
            if (latestEpisodeRef.current.get(id) === targetEpisode) {
              latestEpisodeRef.current.delete(id);
              originalEpisodesRef.current.delete(id);
              episodeSaveStatus.set(id, "saved");
              savedIndicatorTimers.current.set(
                id,
                setTimeout(() => {
                  savedIndicatorTimers.current.delete(id);
                  episodeSaveStatus.set(id, undefined);
                }, EPISODE_SAVED_INDICATOR_MS),
              );
            }
          } catch (err) {
            toast.error(
              getErrorMessage(err, "Failed to save the episode. Please try again."),
            );
            const rollbackEpisode = originalEpisodesRef.current.get(id);
            if (rollbackEpisode !== undefined) {
              setItems((prev) =>
                prev.map((i) =>
                  i.id === id ? { ...i, episode: rollbackEpisode } : i,
                ),
              );
              originalEpisodesRef.current.delete(id);
            }
            latestEpisodeRef.current.delete(id);
            episodeSaveStatus.set(id, undefined);
          }
        });
      }, EPISODE_SAVE_DEBOUNCE_MS);

      episodeDebounceTimers.current.set(id, timer);
    },
    [episodeSaveStatus],
  );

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
      statusCounts: optimisticCounts,
      totalCount: optimisticCounts.ALL,
    }),
    [status, optimisticCounts],
  );

  const actionsValue = useMemo<AnimeActionsContextValue>(
    () => ({
      loadMore,
      refreshList,
      setStatus,
      setSearchQuery,
      addAnime: handleAddAnime,
      updateAnime: handleUpdateAnime,
      deleteAnime: handleDeleteAnime,
      updateEpisode: handleUpdateEpisode,
    }),
    [
      loadMore,
      refreshList,
      handleAddAnime,
      handleUpdateAnime,
      handleDeleteAnime,
      handleUpdateEpisode,
    ],
  );

  const tableSettingsValue = useMemo<TableSettingsContextValue>(
    () => ({
      viewMode,
      setViewMode,
      showOriginalTitle,
      setShowOriginalTitle,
      showPosterInTableRow,
      setShowPosterInTableRow,
    }),
    [
      viewMode,
      setViewMode,
      showOriginalTitle,
      setShowOriginalTitle,
      showPosterInTableRow,
      setShowPosterInTableRow,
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
