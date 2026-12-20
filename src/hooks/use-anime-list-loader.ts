"use client";

import {
  useCallback,
  useEffect,
  useRef,
  useState,
  type Dispatch,
  type MutableRefObject,
  type SetStateAction,
} from "react";
import { ANIME_PAGE_SIZE } from "@/constants/anime";
import { fetchAnimeBatch, fetchAnimeCounts } from "@/lib/anime-api";
import { getErrorMessage } from "@/lib/errors";
import { listStateKey, type ListUrlState } from "@/lib/list-url-state";
import { toast } from "@/lib/toast";
import type {
  AnimeBatchResult,
  AnimeCounts,
  AnimeSort,
  FilterableAnime,
  StatusFilter,
} from "@/types/anime";

/** Latest list state, for callbacks that must keep a stable identity. */
export type LatestListState = {
  items: FilterableAnime[];
  status: StatusFilter;
  searchQuery: string;
  sort: AnimeSort;
  hasMore: boolean;
  nextOffset: number | null;
};

type UseAnimeListLoaderOptions = {
  initialBatch: AnimeBatchResult;
  initialCounts: AnimeCounts;
  /** Filters the server used for `initialBatch` */
  initialListState: ListUrlState;
  status: StatusFilter;
  searchQuery: string;
  sort: AnimeSort;
};

export type AnimeListLoader = {
  items: FilterableAnime[];
  setItems: Dispatch<SetStateAction<FilterableAnime[]>>;
  hasMore: boolean;
  counts: AnimeCounts;
  setCounts: Dispatch<SetStateAction<AnimeCounts>>;
  isLoading: boolean;
  isLoadingMore: boolean;
  latest: MutableRefObject<LatestListState>;
  loadMore: () => Promise<void>;
  refreshList: () => Promise<void>;
};

/**
 * Holds the loaded list and its counters and keeps them in step with the
 * filters: refetches when they change, loads further pages, refreshes on
 * demand. Responses that belong to an older list are ignored.
 */
export const useAnimeListLoader = ({
  initialBatch,
  initialCounts,
  initialListState,
  status,
  searchQuery,
  sort,
}: UseAnimeListLoaderOptions): AnimeListLoader => {
  const [items, setItems] = useState<FilterableAnime[]>(initialBatch.items);
  const [hasMore, setHasMore] = useState<boolean>(initialBatch.hasMore);
  const [nextOffset, setNextOffset] = useState<number | null>(
    initialBatch.nextOffset,
  );
  const [counts, setCounts] = useState<AnimeCounts>(initialCounts);
  const [isLoading, setIsLoading] = useState(false);
  const [isLoadingMore, setIsLoadingMore] = useState(false);

  // Latest state for callbacks that must keep a stable identity
  const latest = useRef<LatestListState>({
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

  // Abort an in-flight list request on unmount
  useEffect(() => () => listAbortRef.current?.abort(), []);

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

  return {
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
  };
};
