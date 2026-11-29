"use client";

import { Film, Plus, SearchX } from "lucide-react";
import type { LucideIcon } from "lucide-react";
import { ANIME_STATUS_CONFIG } from "@/constants/anime";
import type { StatusFilter } from "@/types/anime";

type EmptyStateAction = {
  label: string;
  onClick: () => void;
  primary?: boolean;
};

type AnimeEmptyStateProps = {
  /** Anime in the whole list, regardless of filters */
  totalCount: number;
  status: StatusFilter;
  searchQuery: string;
  onAdd: () => void;
  onClearSearch: () => void;
  onShowAll: () => void;
};

const ACTION_BASE_CLASS =
  "inline-flex h-9 cursor-pointer items-center gap-1.5 rounded-full px-4 text-xs font-semibold transition-all active:scale-95 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500/50";

/** Explains why the list is empty and offers the next step. */
export const AnimeEmptyState = ({
  totalCount,
  status,
  searchQuery,
  onAdd,
  onClearSearch,
  onShowAll,
}: AnimeEmptyStateProps) => {
  let icon: LucideIcon = Film;
  let title: string;
  let description: string;
  let actions: EmptyStateAction[];

  if (totalCount === 0) {
    title = "Your list is empty";
    description =
      "Add the anime you're watching to start tracking episodes and seasons.";
    actions = [{ label: "Add your first anime", onClick: onAdd, primary: true }];
  } else if (searchQuery.trim()) {
    icon = SearchX;
    title = `No results for “${searchQuery.trim()}”`;
    description =
      status === "ALL"
        ? "Try a different title or the original name."
        : `Nothing matches in ${ANIME_STATUS_CONFIG[status].label}. Try all statuses or a different title.`;
    actions = [
      { label: "Clear search", onClick: onClearSearch, primary: true },
      ...(status === "ALL"
        ? []
        : [{ label: "Search all statuses", onClick: onShowAll }]),
    ];
  } else {
    const label =
      status === "ALL" ? "" : ANIME_STATUS_CONFIG[status].label.toLowerCase();
    title = `No ${label} anime yet`;
    description = "Anime you mark with this status will show up here.";
    actions = [
      { label: "Show all", onClick: onShowAll, primary: true },
      { label: "Add anime", onClick: onAdd },
    ];
  }

  const Icon = icon;

  return (
    <div className="flex flex-col items-center rounded-2xl border border-dashed border-border/70 bg-card/30 px-6 py-12 text-center">
      <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-indigo-500/10 text-indigo-500">
        <Icon className="h-6 w-6" />
      </div>
      <h2 className="mt-4 text-sm font-semibold text-foreground">{title}</h2>
      <p className="mt-1 max-w-sm text-xs text-muted-foreground">
        {description}
      </p>
      <div className="mt-5 flex flex-wrap items-center justify-center gap-2">
        {actions.map(({ label, onClick, primary }) => (
          <button
            key={label}
            type="button"
            onClick={onClick}
            className={
              primary
                ? `${ACTION_BASE_CLASS} bg-linear-to-r from-indigo-600 to-purple-600 text-white shadow-md shadow-indigo-500/20 hover:from-indigo-500 hover:to-purple-500`
                : `${ACTION_BASE_CLASS} border border-border/60 bg-background/50 text-foreground hover:bg-accent`
            }
          >
            {primary && label.startsWith("Add") && (
              <Plus className="h-3.5 w-3.5 stroke-[2.5]" />
            )}
            {label}
          </button>
        ))}
      </div>
    </div>
  );
};
