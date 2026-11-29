"use client";

import { useSyncExternalStore } from "react";

export type EpisodeSaveStatus = "pending" | "saved";

type Listener = () => void;

/**
 * Per-anime save status for episode changes, kept outside React state so a
 * status change re-renders only the indicator of that one anime instead of
 * the whole list.
 */
export const createEpisodeSaveStatusStore = () => {
  const statuses = new Map<string, EpisodeSaveStatus>();
  const listeners = new Set<Listener>();

  return {
    get: (id: string) => statuses.get(id),
    set: (id: string, status: EpisodeSaveStatus | undefined) => {
      if (statuses.get(id) === status) return;
      if (status) statuses.set(id, status);
      else statuses.delete(id);
      listeners.forEach((listener) => listener());
    },
    subscribe: (listener: Listener) => {
      listeners.add(listener);
      return () => {
        listeners.delete(listener);
      };
    },
  };
};

export type EpisodeSaveStatusStore = ReturnType<
  typeof createEpisodeSaveStatusStore
>;

export const useEpisodeSaveStatusFromStore = (
  store: EpisodeSaveStatusStore,
  id: string,
) =>
  useSyncExternalStore(
    store.subscribe,
    () => store.get(id),
    () => undefined,
  );
