"use client";

import {
  useCallback,
  useEffect,
  useRef,
  useState,
  type Dispatch,
  type SetStateAction,
  type TransitionStartFunction,
} from "react";
import { updateAnimeEpisode } from "@/actions/anime";
import { unwrapActionResult } from "@/lib/action-result";
import { getErrorMessage } from "@/lib/errors";
import { toast } from "@/lib/toast";
import { createEpisodeSaveStatusStore } from "@/context/episode-save-status";
import type { FilterableAnime } from "@/types/anime";

const EPISODE_SAVE_DEBOUNCE_MS = 500;
const EPISODE_SAVED_INDICATOR_MS = 1500;

type Timer = ReturnType<typeof setTimeout>;

type UseDebouncedEpisodeSyncOptions = {
  /** Current list, read when a click starts (for rollback) */
  getItems: () => FilterableAnime[];
  setItems: Dispatch<SetStateAction<FilterableAnime[]>>;
  startTransition: TransitionStartFunction;
  /** Called once an episode change has been saved on the server */
  onSaved?: (id: string) => void;
};

/**
 * Episode +/- clicks update the list immediately and are saved once the user
 * stops clicking (per anime). The save status (pending → saved) is published
 * through a small store so only the affected stepper re-renders. On failure
 * the episode is rolled back and an error toast is shown.
 */
export const useDebouncedEpisodeSync = ({
  getItems,
  setItems,
  startTransition,
  onSaved,
}: UseDebouncedEpisodeSyncOptions) => {
  const [saveStatus] = useState(createEpisodeSaveStatusStore);

  const debounceTimers = useRef(new Map<string, Timer>());
  const savedIndicatorTimers = useRef(new Map<string, Timer>());
  const latestEpisodes = useRef(new Map<string, number>());
  const originalEpisodes = useRef(new Map<string, number>());

  // Clear pending timers on unmount
  useEffect(() => {
    const debounce = debounceTimers.current;
    const indicator = savedIndicatorTimers.current;
    return () => {
      debounce.forEach(clearTimeout);
      debounce.clear();
      indicator.forEach(clearTimeout);
      indicator.clear();
    };
  }, []);

  const setEpisodeLocally = useCallback(
    (id: string, episode: number) =>
      setItems((prev) =>
        prev.map((item) => (item.id === id ? { ...item, episode } : item)),
      ),
    [setItems],
  );

  /** Forget the pending save for an anime (e.g. before a full update/delete) */
  const cancelPendingSave = useCallback(
    (id: string) => {
      const pendingTimer = debounceTimers.current.get(id);
      if (!pendingTimer) return;
      clearTimeout(pendingTimer);
      debounceTimers.current.delete(id);
      latestEpisodes.current.delete(id);
      originalEpisodes.current.delete(id);
      saveStatus.set(id, undefined);
    },
    [saveStatus],
  );

  const markSaved = useCallback(
    (id: string) => {
      saveStatus.set(id, "saved");
      savedIndicatorTimers.current.set(
        id,
        setTimeout(() => {
          savedIndicatorTimers.current.delete(id);
          saveStatus.set(id, undefined);
        }, EPISODE_SAVED_INDICATOR_MS),
      );
    },
    [saveStatus],
  );

  const save = useCallback(
    (id: string) => {
      debounceTimers.current.delete(id);
      const targetEpisode = latestEpisodes.current.get(id);
      if (targetEpisode === undefined) {
        saveStatus.set(id, undefined);
        return;
      }

      // Back to where it started: nothing to save
      if (originalEpisodes.current.get(id) === targetEpisode) {
        latestEpisodes.current.delete(id);
        originalEpisodes.current.delete(id);
        saveStatus.set(id, undefined);
        return;
      }

      startTransition(async () => {
        try {
          await unwrapActionResult(updateAnimeEpisode(id, targetEpisode));

          // A newer click may already be waiting; it reports its own status
          if (latestEpisodes.current.get(id) === targetEpisode) {
            latestEpisodes.current.delete(id);
            originalEpisodes.current.delete(id);
            markSaved(id);
            onSaved?.(id);
          }
        } catch (err) {
          toast.error(
            getErrorMessage(err, "Failed to save the episode. Please try again."),
          );
          const rollbackEpisode = originalEpisodes.current.get(id);
          if (rollbackEpisode !== undefined) {
            setEpisodeLocally(id, rollbackEpisode);
            originalEpisodes.current.delete(id);
          }
          latestEpisodes.current.delete(id);
          saveStatus.set(id, undefined);
        }
      });
    },
    [saveStatus, startTransition, markSaved, setEpisodeLocally, onSaved],
  );

  const updateEpisode = useCallback(
    (id: string, newEpisode: number) => {
      // Remember the episode before this series of clicks, for rollback
      if (!originalEpisodes.current.has(id)) {
        const current = getItems().find((item) => item.id === id);
        if (current) originalEpisodes.current.set(id, current.episode);
      }

      latestEpisodes.current.set(id, newEpisode);
      clearTimeout(savedIndicatorTimers.current.get(id));
      savedIndicatorTimers.current.delete(id);
      saveStatus.set(id, "pending");

      setEpisodeLocally(id, newEpisode);

      clearTimeout(debounceTimers.current.get(id));
      debounceTimers.current.set(
        id,
        setTimeout(() => save(id), EPISODE_SAVE_DEBOUNCE_MS),
      );
    },
    [getItems, saveStatus, setEpisodeLocally, save],
  );

  return { updateEpisode, cancelPendingSave, saveStatus };
};
