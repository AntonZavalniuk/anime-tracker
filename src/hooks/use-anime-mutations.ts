"use client";

import {
  useCallback,
  useOptimistic,
  useTransition,
  type Dispatch,
  type MutableRefObject,
  type SetStateAction,
} from "react";
import { createId } from "@paralleldrive/cuid2";
import { addNewAnime, deleteAnime, updateAnime } from "@/actions/anime";
import type { AnimeActionsContextValue } from "@/context/anime-contexts";
import { useDebouncedEpisodeSync } from "@/hooks/use-debounced-episode-sync";
import type { LatestListState } from "@/hooks/use-anime-list-loader";
import { unwrapActionResult } from "@/lib/action-result";
import { animeGroupKey, pruneGroupIfNotOnTab } from "@/lib/anime-groups";
import { moveToFront, placeBySort } from "@/lib/anime-mappers";
import { getErrorMessage } from "@/lib/errors";
import { toast } from "@/lib/toast";
import type {
  AnimeCounts,
  AnimeSort,
  FilterableAnime,
  StatusFilter,
  UpdateAnimeInput,
} from "@/types/anime";

type OptimisticAction =
  | { type: "ADD"; payload: FilterableAnime }
  | { type: "UPDATE"; payload: FilterableAnime }
  | { type: "DELETE"; payload: { id: string } };

type UseAnimeMutationsOptions = {
  items: FilterableAnime[];
  setItems: Dispatch<SetStateAction<FilterableAnime[]>>;
  setCounts: Dispatch<SetStateAction<AnimeCounts>>;
  hasMore: boolean;
  status: StatusFilter;
  sort: AnimeSort;
  latest: MutableRefObject<LatestListState>;
};

type AnimeMutations = Pick<
  AnimeActionsContextValue,
  "addAnime" | "updateAnime" | "deleteAnime" | "updateEpisode"
> & {
  /** The list with pending adds / edits / deletes already applied */
  optimisticItems: FilterableAnime[];
  episodeSaveStatus: ReturnType<typeof useDebouncedEpisodeSync>["saveStatus"];
};

/**
 * Add, edit, delete and episode changes. Each shows up in the list at once
 * (optimistic) and is reconciled with the server's answer, or rolled back if
 * the server says no.
 */
export const useAnimeMutations = ({
  items,
  setItems,
  setCounts,
  hasMore,
  status,
  sort,
  latest,
}: UseAnimeMutationsOptions): AnimeMutations => {
  const [, startActionTransition] = useTransition();

  // Optimistic updates for anime list
  const [optimisticItems, setOptimisticItems] = useOptimistic(
    items,
    (currentItems, action: OptimisticAction) => {
      switch (action.type) {
        case "ADD": {
          if (currentItems.some((item) => item.id === action.payload.id)) {
            return currentItems;
          }
          // A season of a group that is already on this tab belongs there too
          const key = animeGroupKey(action.payload.title);
          const onTab =
            status === "ALL" ||
            action.payload.status === status ||
            currentItems.some(
              (item) =>
                item.status === status && animeGroupKey(item.title) === key,
            );
          if (!onTab) return currentItems;
          return placeBySort(currentItems, action.payload, sort, hasMore);
        }
        case "UPDATE": {
          const previous = currentItems.find(
            (item) => item.id === action.payload.id,
          );
          let next = currentItems.map((item) =>
            item.id === action.payload.id
              ? { ...item, ...action.payload }
              : item,
          );
          next = pruneGroupIfNotOnTab(
            next,
            animeGroupKey(action.payload.title),
            status,
          );
          if (previous) {
            next = pruneGroupIfNotOnTab(
              next,
              animeGroupKey(previous.title),
              status,
            );
          }
          return next;
        }
        case "DELETE": {
          const removed = currentItems.find(
            (item) => item.id === action.payload.id,
          );
          const next = currentItems.filter(
            (item) => item.id !== action.payload.id,
          );
          return removed
            ? pruneGroupIfNotOnTab(next, animeGroupKey(removed.title), status)
            : next;
        }
        default:
          return currentItems;
      }
    },
  );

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

  const getItems = useCallback(() => latest.current.items, [latest]);

  // With "Recently updated" sorting, a just-saved anime belongs at the top.
  // Done after the save (not on click) so the row doesn't jump away from
  // the cursor while the user is still clicking +/-.
  const moveToTopIfSortedByUpdate = useCallback(
    (id: string) => {
      if (latest.current.sort !== "updated") return;
      setItems((prev) => moveToFront(prev, id));
    },
    [latest, setItems],
  );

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
        note: input.note,
      };

      await runActionTransition(async () => {
        setOptimisticItems({ type: "ADD", payload: optimisticItem });

        const { anime: created, counts: newCounts } = await toast.promise(
          unwrapActionResult(addNewAnime({ ...input, id: newId })),
          {
            loading: "Adding anime...",
            success: (res) => `"${res.anime.title}" has been added to your list.`,
            error: (err) => getErrorMessage(err),
          },
        );

        const currentStatus = latest.current.status;
        setItems((prev) =>
          pruneGroupIfNotOnTab(
            placeBySort(
              prev.filter((i) => i.id !== newId),
              created,
              latest.current.sort,
              latest.current.hasMore,
            ),
            animeGroupKey(created.title),
            currentStatus,
          ),
        );
        setCounts(newCounts);
      });
    },
    [runActionTransition, setOptimisticItems, latest, setItems, setCounts],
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
        note: input.note,
      };

      const prevItem = latest.current.items.find((i) => i.id === id);

      await runActionTransition(async () => {
        setOptimisticItems({ type: "UPDATE", payload: optimisticItem });

        const { anime: updated, counts: newCounts } = await toast.promise(
          unwrapActionResult(updateAnime(id, input)),
          {
            loading: "Updating anime...",
            success: (res) => `"${res.anime.title}" has been updated in your list.`,
            error: (err) => getErrorMessage(err),
          },
        );

        const currentStatus = latest.current.status;
        setItems((prev) => {
          let next = placeBySort(
            prev,
            updated,
            latest.current.sort,
            latest.current.hasMore,
          );
          next = pruneGroupIfNotOnTab(
            next,
            animeGroupKey(updated.title),
            currentStatus,
          );
          if (prevItem) {
            next = pruneGroupIfNotOnTab(
              next,
              animeGroupKey(prevItem.title),
              currentStatus,
            );
          }
          return next;
        });
        setCounts(newCounts);
      });
    },
    [
      runActionTransition,
      cancelPendingEpisodeSave,
      setOptimisticItems,
      latest,
      setItems,
      setCounts,
    ],
  );

  // Action: Delete Anime (resolves after the server confirms, rejects on failure)
  const handleDeleteAnime = useCallback(
    async (id: string) => {
      cancelPendingEpisodeSave(id);

      await runActionTransition(async () => {
        setOptimisticItems({ type: "DELETE", payload: { id } });

        const deleted = await toast.promise(
          unwrapActionResult(deleteAnime(id)),
          {
            loading: "Deleting anime...",
            success: (res) =>
              `"${res.title}" has been deleted from your list.`,
            error: (err) => getErrorMessage(err),
          },
        );

        setItems((prev) =>
          pruneGroupIfNotOnTab(
            prev.filter((i) => i.id !== id),
            animeGroupKey(deleted.title),
            latest.current.status,
          ),
        );
        setCounts(deleted.counts);
      });
    },
    [
      runActionTransition,
      cancelPendingEpisodeSave,
      setOptimisticItems,
      latest,
      setItems,
      setCounts,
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
                note: item.note,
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
    [latest, updateEpisode, handleUpdateAnime],
  );

  return {
    optimisticItems,
    episodeSaveStatus,
    addAnime: handleAddAnime,
    updateAnime: handleUpdateAnime,
    deleteAnime: handleDeleteAnime,
    updateEpisode: handleUpdateEpisode,
  };
};
