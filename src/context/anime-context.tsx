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
import { useSearchParams } from "next/navigation";
import type {
  AnimeSort,
  StatusFilter,
  FilterableAnime,
  AnimeCounts,
  AnimeBatchResult,
  UpdateAnimeInput,
  ViewMode,
} from "@/types/anime";
import {
  addNewAnime,
  updateAnime,
  deleteAnime,
} from "@/actions/anime";
import { updateTableSettings } from "@/actions/table-settings";
import { ANIME_PAGE_SIZE } from "@/constants/anime";
import {
  listStateKey,
  parseListUrlState,
  toListSearch,
  type ListUrlState,
} from "@/lib/list-url-state";
import { fetchAnimeBatch, fetchAnimeCounts } from "@/lib/anime-api";
import { moveToFront, placeBySort } from "@/lib/anime-mappers";
import { toast } from "@/lib/toast";
import { getErrorMessage } from "@/lib/errors";
import { unwrapActionResult } from "@/lib/action-result";
import {
  useEpisodeSaveStatusFromStore,
  type EpisodeSaveStatusStore,
} from "@/context/episode-save-status";
import { useDebouncedEpisodeSync } from "@/hooks/use-debounced-episode-sync";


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
  searchQuery: string;
  sort: AnimeSort;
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
  setSort: (sort: AnimeSort) => void;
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
  /** Filters the server used for `initialBatch` */
  initialListState: ListUrlState;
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
  initialListState,
  initialTableSettings,
}: AnimeProviderProps) => {
  const [items, setItems] = useState<FilterableAnime[]>(initialBatch.items);
  const [hasMore, setHasMore] = useState<boolean>(initialBatch.hasMore);
  const [nextOffset, setNextOffset] = useState<number | null>(
    initialBatch.nextOffset,
  );

  // Status, search and sort live in the URL (?status=&q=&sort=), so they
  // survive reloads, work with back/forward and can be shared as a link.
  const searchParams = useSearchParams();
  const { status, query: searchQuery, sort } = useMemo(
    () => parseListUrlState(searchParams),
    [searchParams],
  );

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
          return placeBySort(currentItems, action.payload, sort, hasMore);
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
  const latest = useRef({
    items,
    status,
    searchQuery,
    sort,
    hasMore,
    nextOffset,
  });
  useEffect(() => {
    latest.current = { items, status, searchQuery, sort, hasMore, nextOffset };
  }, [items, status, searchQuery, sort, hasMore, nextOffset]);

  // The server rendered the first page for the URL's filters; skip fetching
  // it again on mount unless the URL changed in between.
  const isFirstMount = useRef(true);
  const [initialListKey] = useState(() => listStateKey(initialListState));

  /** Writes list filters to the URL; useSearchParams then re-renders us. */
  const updateListUrl = useCallback(
    (patch: Partial<ListUrlState>, mode: "push" | "replace") => {
      const current = parseListUrlState(
        new URLSearchParams(window.location.search),
      );
      const next = { ...current, ...patch };
      if (listStateKey(next) === listStateKey(current)) return;
      const url = `${window.location.pathname}${toListSearch(next)}`;
      if (mode === "push") window.history.pushState(null, "", url);
      else window.history.replaceState(null, "", url);
    },
    [],
  );

  // Status and sort are deliberate choices (back button returns to them);
  // typing in search replaces the entry instead of adding one per pause.
  const setStatus = useCallback(
    (next: StatusFilter) => updateListUrl({ status: next }, "push"),
    [updateListUrl],
  );
  const setSort = useCallback(
    (next: AnimeSort) => updateListUrl({ sort: next }, "push"),
    [updateListUrl],
  );
  const setSearchQuery = useCallback(
    (next: string) => updateListUrl({ query: next }, "replace"),
    [updateListUrl],
  );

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

  // Abort an in-flight list request on unmount
  useEffect(() => () => listAbortRef.current?.abort(), []);

  const getItems = useCallback(() => latest.current.items, []);

  // With "Recently updated" sorting, a just-saved anime belongs at the top.
  // Done after the save (not on click) so the row doesn't jump away from
  // the cursor while the user is still clicking +/-.
  const moveToTopIfSortedByUpdate = useCallback((id: string) => {
    if (latest.current.sort !== "updated") return;
    setItems((prev) => moveToFront(prev, id));
  }, []);
  const {
    updateEpisode,
    cancelPendingSave: cancelPendingEpisodeSave,
    saveStatus: episodeSaveStatus,
  } = useDebouncedEpisodeSync({
    getItems,
    setItems,
    startTransition: startActionTransition,
    onSaved: moveToTopIfSortedByUpdate,
  });

  // Refetch batch when status or search query changes
  useEffect(() => {
    if (isFirstMount.current) {
      isFirstMount.current = false;
      const matchesServer =
        listStateKey({ status, query: searchQuery, sort }) === initialListKey;
      if (matchesServer) return;
    }

    const { requestId, signal } = startListRequest();
    setIsLoading(true);

    fetchAnimeBatch(
      { offset: 0, limit: ANIME_PAGE_SIZE, status, query: searchQuery, sort },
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
  }, [status, searchQuery, sort, initialListKey, startListRequest]);

  // Infinite scroll loader
  const loadMore = useCallback(async () => {
    const { hasMore, nextOffset, items, status, searchQuery, sort } =
      latest.current;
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
          limit: ANIME_PAGE_SIZE,
          status,
          query: searchQuery,
          sort,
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
    const { status, searchQuery, sort } = latest.current;
    const { requestId, signal } = startListRequest();
    setIsLoading(true);
    try {
      const [batch, newCounts] = await Promise.all([
        fetchAnimeBatch(
          {
            offset: 0,
            limit: ANIME_PAGE_SIZE,
            status,
            query: searchQuery,
            sort,
          },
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
          return placeBySort(
            prev.filter((i) => i.id !== newId),
            created,
            latest.current.sort,
            latest.current.hasMore,
          );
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
          return placeBySort(
            prev,
            updated,
            latest.current.sort,
            latest.current.hasMore,
          );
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

  // Episode change + a one-click "mark as completed" when the last episode
  // of a title that isn't completed yet is reached.
  const handleUpdateEpisode = useCallback(
    (id: string, newEpisode: number) => {
      const item = latest.current.items.find((i) => i.id === id);
      updateEpisode(id, newEpisode);
      if (!item) return;

      const toastId = `complete-${id}`;
      const reachedEnd =
        item.episodes > 0 &&
        newEpisode >= item.episodes &&
        item.episode < item.episodes;

      if (reachedEnd && item.status !== "COMPLETED") {
        toast(`Finished “${item.title}”?`, {
          id: toastId,
          description: "You've reached the last episode.",
          duration: 8000,
          action: {
            label: "Mark completed",
            onClick: () => {
              handleUpdateAnime(id, {
                title: item.title,
                originalTitle: item.originalTitle,
                posterUrl: item.posterUrl,
                season: item.season,
                episode: newEpisode,
                episodes: item.episodes,
                status: "COMPLETED",
              }).catch(() => {
                // The error toast is shown by handleUpdateAnime
              });
            },
          },
        });
      } else if (newEpisode < item.episodes) {
        toast.dismiss(toastId);
      }
    },
    [updateEpisode, handleUpdateAnime],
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
      searchQuery,
      sort,
      statusCounts: optimisticCounts,
      totalCount: optimisticCounts.ALL,
    }),
    [status, searchQuery, sort, optimisticCounts],
  );

  const actionsValue = useMemo<AnimeActionsContextValue>(
    () => ({
      loadMore,
      refreshList,
      setStatus,
      setSearchQuery,
      setSort,
      addAnime: handleAddAnime,
      updateAnime: handleUpdateAnime,
      deleteAnime: handleDeleteAnime,
      updateEpisode: handleUpdateEpisode,
    }),
    [
      loadMore,
      refreshList,
      setStatus,
      setSearchQuery,
      setSort,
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
