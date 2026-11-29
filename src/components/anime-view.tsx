"use client";

import { useEffect, useRef, useState } from "react";
import { Loader2 } from "lucide-react";
import {
  useAnimeActions,
  useAnimeList,
  useTableSettings,
} from "@/context/anime-context";
import { AnimeNotFound } from "@/components/anime-not-found";
import { AnimeGrid } from "@/components/anime-grid";
import { AnimeList } from "@/components/anime-list";
import { AnimeDialog } from "@/components/anime-dialog";
import { AnimeDeleteDialog } from "@/components/anime-delete-dialog";
import type { FilterableAnime } from "@/types/anime";

export const AnimeView = () => {
  const { animeList, hasMore, isLoading, isLoadingMore } = useAnimeList();
  const { viewMode, showOriginalTitle, showPosterInTableRow } =
    useTableSettings();
  const { loadMore } = useAnimeActions();

  // One pair of edit/delete dialogs shared by the table and grid views
  const [editingAnime, setEditingAnime] = useState<FilterableAnime | null>(
    null,
  );
  const [deletingAnime, setDeletingAnime] = useState<FilterableAnime | null>(
    null,
  );

  const sentinelRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const sentinel = sentinelRef.current;
    if (!sentinel) return;

    const observer = new IntersectionObserver(
      (entries) => {
        const entry = entries[0];
        if (entry?.isIntersecting && hasMore && !isLoadingMore && !isLoading) {
          loadMore();
        }
      },
      {
        // Start loading the next page well before the user reaches the end
        rootMargin: "800px",
      },
    );

    observer.observe(sentinel);
    return () => observer.disconnect();
  }, [hasMore, isLoadingMore, isLoading, loadMore]);

  if (isLoading && animeList.length === 0) {
    return (
      <div className="flex min-h-64 items-center justify-center py-12">
        <Loader2 className="h-8 w-8 animate-spin text-muted-foreground" />
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {animeList.length === 0 ? (
        <AnimeNotFound />
      ) : viewMode === "GRID" ? (
        <AnimeGrid
          animeList={animeList}
          showOriginalTitle={showOriginalTitle}
          onEdit={setEditingAnime}
          onDelete={setDeletingAnime}
        />
      ) : (
        <AnimeList
          animeList={animeList}
          showOriginalTitle={showOriginalTitle}
          showPosterInTableRow={showPosterInTableRow}
          onEdit={setEditingAnime}
          onDelete={setDeletingAnime}
        />
      )}

      {/* Sentinel element for infinite scroll */}
      {hasMore && <div ref={sentinelRef} className="h-6 w-full" />}

      {isLoadingMore && (
        <div className="flex items-center justify-center py-6">
          <Loader2 className="h-6 w-6 animate-spin text-indigo-500" />
        </div>
      )}

      <AnimeDialog
        isOpen={Boolean(editingAnime)}
        onClose={() => setEditingAnime(null)}
        anime={editingAnime}
      />
      <AnimeDeleteDialog
        isOpen={Boolean(deletingAnime)}
        onClose={() => setDeletingAnime(null)}
        anime={deletingAnime}
      />
    </div>
  );
};
