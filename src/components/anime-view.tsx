"use client";

import { useEffect, useRef, useState } from "react";
import { Loader2 } from "lucide-react";
import {
  useAnimeActions,
  useAnimeFilter,
  useAnimeList,
  useTableSettings,
} from "@/context/anime-context";
import { AnimeEmptyState } from "@/components/anime-empty-state";
import { cn } from "@/lib/utils";
import { AnimeGrid } from "@/components/anime-grid";
import { AnimeList } from "@/components/anime-list";
import { AnimeDialog } from "@/components/anime-dialog";
import { AnimeDeleteDialog } from "@/components/anime-delete-dialog";
import type { FilterableAnime } from "@/types/anime";

export const AnimeView = () => {
  const { animeList, hasMore, isLoading, isLoadingMore } = useAnimeList();
  const { viewMode, showOriginalTitle, showPosterInTableRow } =
    useTableSettings();
  const { loadMore, setSearchQuery, setStatus } = useAnimeActions();
  const { status, searchQuery, totalCount } = useAnimeFilter();
  const [isAddOpen, setIsAddOpen] = useState(false);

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
      <div
        role="status"
        className="flex min-h-64 items-center justify-center py-12"
      >
        <Loader2 className="h-8 w-8 animate-spin text-muted-foreground" />
        <span className="sr-only">Loading your anime…</span>
      </div>
    );
  }

  return (
    <div
      // Keep the previous results visible but dimmed while a new filter loads
      aria-busy={isLoading}
      className={cn(
        "space-y-6 transition-opacity duration-200",
        isLoading && "pointer-events-none opacity-60",
      )}
    >
      {animeList.length === 0 ? (
        <AnimeEmptyState
          totalCount={totalCount}
          status={status}
          searchQuery={searchQuery}
          onAdd={() => setIsAddOpen(true)}
          onClearSearch={() => setSearchQuery("")}
          onShowAll={() => setStatus("ALL")}
        />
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

      <AnimeDialog isOpen={isAddOpen} onClose={() => setIsAddOpen(false)} />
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
