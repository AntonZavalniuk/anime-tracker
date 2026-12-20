"use client";

import { useCallback, useMemo } from "react";
import { useSearchParams } from "next/navigation";
import type { AnimeSort, StatusFilter } from "@/types/anime";
import {
  listStateKey,
  parseListUrlState,
  toListSearch,
  type ListUrlState,
} from "@/lib/list-url-state";

/**
 * Status, search and sort live in the URL (?status=&q=&sort=), so they
 * survive reloads, work with back/forward and can be shared as a link.
 * The setters write the URL; `useSearchParams` then re-renders the caller.
 */
export const useListUrlState = () => {
  const searchParams = useSearchParams();
  const { status, query: searchQuery, sort } = useMemo(
    () => parseListUrlState(searchParams),
    [searchParams],
  );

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

  return { status, searchQuery, sort, setStatus, setSort, setSearchQuery };
};
