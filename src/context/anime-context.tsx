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
  getAnimeBatch,
  getAnimeCounts,
  addNewAnime,
  updateAnime,
  deleteAnime,
  updateAnimeEpisode,
} from "@/actions/anime";
import type { ViewMode } from "@/actions/table-settings";
import { updateTableSettings } from "@/actions/table-settings";
import { toast } from "@/lib/toast";
import { getErrorMessage } from "@/lib/errors";
import { unwrapActionResult } from "@/lib/action-result";

export type StatusFilter = AnimeStatus | "ALL";

type OptimisticAction =
  | { type: "ADD"; payload: FilterableAnime }
  | { type: "UPDATE"; payload: FilterableAnime }
  | { type: "DELETE"; payload: { id: string } }
  | { type: "UPDATE_EPISODE"; payload: { id: string; episode: number } };

interface AnimeContextValue {
  animeList: FilterableAnime[];
  hasMore: boolean;
  isLoading: boolean;
  isLoadingMore: boolean;
  loadMore: () => Promise<void>;
  refreshList: () => Promise<void>;

  status: StatusFilter;
  setStatus: (status: StatusFilter) => void;
  query: string;
  setQuery: (query: string) => void;
  statusCounts: AnimeCounts;
  totalCount: number;

  viewMode: ViewMode;
  setViewMode: (mode: ViewMode) => void;
  showOriginalTitle: boolean;
  setShowOriginalTitle: (show: boolean) => void;
  showPosterInTableRow: boolean;
  setShowPosterInTableRow: (show: boolean) => void;

  addAnime: (input: UpdateAnimeInput) => Promise<void>;
  updateAnime: (id: string, input: UpdateAnimeInput) => Promise<void>;
  deleteAnime: (id: string) => Promise<void>;
  updateEpisode: (id: string, episode: number) => Promise<void>;
}

const AnimeContext = createContext<AnimeContextValue | null>(null);

export function useAnime() {
  const context = useContext(AnimeContext);
  if (!context) {
    throw new Error("useAnime must be used within an AnimeProvider");
  }
  return context;
}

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
  const [query, setQuery] = useState("");
  const [debouncedQuery, setDebouncedQuery] = useState("");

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
        case "UPDATE_EPISODE":
          return currentItems.map((item) =>
            item.id === action.payload.id
              ? { ...item, episode: action.payload.episode }
              : item,
          );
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

  // Debounce search query
  useEffect(() => {
    const timer = setTimeout(() => {
      setDebouncedQuery(query);
    }, 300);
    return () => clearTimeout(timer);
  }, [query]);

  // Track initial render to skip re-fetching what was already provided via initialBatch
  const isFirstMount = useRef(true);

  // Incremented whenever the list is replaced (filter change / refresh).
  // Responses that belong to an older list are ignored.
  const listRequestIdRef = useRef(0);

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
  const latestEpisodeRef = useRef<Map<string, number>>(new Map());
  const originalEpisodesRef = useRef<Map<string, number>>(new Map());

  // Latest items for callbacks that must keep a stable identity
  const itemsRef = useRef(items);
  useEffect(() => {
    itemsRef.current = items;
  }, [items]);

  // Cleanup pending episode debounce timers on unmount
  useEffect(() => {
    const timers = episodeDebounceTimers.current;
    return () => {
      timers.forEach((timer) => clearTimeout(timer));
      timers.clear();
    };
  }, []);

  // Refetch batch when status or debounced query changes
  useEffect(() => {
    if (isFirstMount.current) {
      isFirstMount.current = false;
      return;
    }

    const requestId = ++listRequestIdRef.current;
    setIsLoading(true);

    getAnimeBatch({
      offset: 0,
      limit: 25,
      status,
      query: debouncedQuery,
    })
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
  }, [status, debouncedQuery]);

  // Infinite scroll loader
  const loadMore = useCallback(async () => {
    if (!hasMore || isLoadingMore || isLoading) return;

    // Remember which list this page belongs to; if the filter changes while
    // it loads, the page must not be appended to the new list.
    const requestId = listRequestIdRef.current;
    setIsLoadingMore(true);
    try {
      const res = await getAnimeBatch({
        offset: nextOffset ?? items.length,
        limit: 25,
        status,
        query: debouncedQuery,
      });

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
      setIsLoadingMore(false);
    }
  }, [
    hasMore,
    isLoadingMore,
    isLoading,
    nextOffset,
    items.length,
    status,
    debouncedQuery,
  ]);

  // Refresh entire list
  const refreshList = useCallback(async () => {
    const requestId = ++listRequestIdRef.current;
    setIsLoading(true);
    try {
      const [batch, newCounts] = await Promise.all([
        getAnimeBatch({
          offset: 0,
          limit: 25,
          status,
          query: debouncedQuery,
        }),
        getAnimeCounts(),
      ]);
      setCounts(newCounts);
      if (requestId !== listRequestIdRef.current) return;
      setItems(batch.items);
      setHasMore(batch.hasMore);
      setNextOffset(batch.nextOffset);
    } finally {
      if (requestId === listRequestIdRef.current) {
        setIsLoading(false);
      }
    }
  }, [status, debouncedQuery]);

  // Persists a table setting; the UI already shows the new value
  const saveTableSettings = useCallback(
    (input: Parameters<typeof updateTableSettings>[0]) => {
      startActionTransition(async () => {
        try {
          await unwrapActionResult(updateTableSettings(input));
        } catch (err) {
          toast.error(getErrorMessage(err, "Failed to save table settings."));
        }
      });
    },
    [],
  );

  // View mode handler
  const setViewMode = useCallback(
    (mode: ViewMode) => {
      setViewModeState(mode);
      saveTableSettings({ viewMode: mode });
    },
    [saveTableSettings],
  );

  // Show original title toggle handler
  const setShowOriginalTitle = useCallback(
    (show: boolean) => {
      setShowOriginalTitleState(show);
      saveTableSettings({ showOriginalTitle: show });
    },
    [saveTableSettings],
  );

  // Show poster in table row toggle handler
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

        setItems((prev) => {
          if (status !== "ALL" && created.status !== status) {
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
    [status, runActionTransition, setOptimisticItems, setOptimisticCounts],
  );

  // Clears a pending debounced episode save, e.g. before a full update/delete
  const cancelPendingEpisodeSave = useCallback((id: string) => {
    const pendingTimer = episodeDebounceTimers.current.get(id);
    if (pendingTimer) {
      clearTimeout(pendingTimer);
      episodeDebounceTimers.current.delete(id);
      latestEpisodeRef.current.delete(id);
      originalEpisodesRef.current.delete(id);
    }
  }, []);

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

      const prevItem = itemsRef.current.find((i) => i.id === id);

      await runActionTransition(async () => {
        setOptimisticItems({ type: "UPDATE", payload: optimisticItem });
        setOptimisticCounts({ type: "UPDATE", payload: optimisticItem });

        const updated = await toast.promise(unwrapActionResult(updateAnime(id, input)), {
          loading: "Updating anime...",
          success: (res) => `"${res.title}" has been updated in your list.`,
          error: (err) => getErrorMessage(err),
        });

        setItems((prev) => {
          if (status !== "ALL" && updated.status !== status) {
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
      status,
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

        const deleted = await toast.promise(unwrapActionResult(deleteAnime(id)), {
          loading: "Deleting anime...",
          success: (res) => `"${res.title}" has been deleted from your list.`,
          error: (err) => getErrorMessage(err),
        });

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

  // Action: Update Episode with Debounce
  const handleUpdateEpisode = useCallback(
    async (id: string, newEpisode: number) => {
      // 1. Remember original episode for rollback on failure
      if (!originalEpisodesRef.current.has(id)) {
        const currentItem = itemsRef.current.find((i) => i.id === id);
        if (currentItem) {
          originalEpisodesRef.current.set(id, currentItem.episode);
        }
      }

      // 2. Track latest requested episode
      latestEpisodeRef.current.set(id, newEpisode);

      // 3. Update local state immediately for instant responsive UI
      setItems((prev) =>
        prev.map((i) => (i.id === id ? { ...i, episode: newEpisode } : i)),
      );

      // 4. Clear existing debounce timer for this anime
      const existingTimer = episodeDebounceTimers.current.get(id);
      if (existingTimer) {
        clearTimeout(existingTimer);
      }

      // 5. Schedule backend update after user stops clicking
      const timer = setTimeout(async () => {
        episodeDebounceTimers.current.delete(id);
        const targetEpisode = latestEpisodeRef.current.get(id);
        if (targetEpisode === undefined) return;

        // If returned to original episode, no backend update needed
        const originalEpisode = originalEpisodesRef.current.get(id);
        if (originalEpisode !== undefined && targetEpisode === originalEpisode) {
          latestEpisodeRef.current.delete(id);
          originalEpisodesRef.current.delete(id);
          return;
        }

        startActionTransition(async () => {
          try {
            await toast.promise(
              unwrapActionResult(updateAnimeEpisode(id, targetEpisode)),
              {
                loading: "Updating episode...",
                success: (res) =>
                  `Current episode of "${res.title}" has been updated.`,
                error: (err) => getErrorMessage(err),
              },
            );
            if (latestEpisodeRef.current.get(id) === targetEpisode) {
              latestEpisodeRef.current.delete(id);
              originalEpisodesRef.current.delete(id);
            }
          } catch {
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
          }
        });
      }, 500);

      episodeDebounceTimers.current.set(id, timer);
    },
    [],
  );

  return (
    <AnimeContext.Provider
      value={{
        animeList: optimisticItems,
        hasMore,
        isLoading,
        isLoadingMore,
        loadMore,
        refreshList,
        status,
        setStatus,
        query,
        setQuery,
        statusCounts: optimisticCounts,
        totalCount: optimisticCounts.ALL,
        viewMode,
        setViewMode,
        showOriginalTitle,
        setShowOriginalTitle,
        showPosterInTableRow,
        setShowPosterInTableRow,
        addAnime: handleAddAnime,
        updateAnime: handleUpdateAnime,
        deleteAnime: handleDeleteAnime,
        updateEpisode: handleUpdateEpisode,
      }}
    >
      {children}
    </AnimeContext.Provider>
  );
};
