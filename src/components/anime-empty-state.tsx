"use client";

import { Film, Plus, SearchX } from "lucide-react";
import type { LucideIcon } from "lucide-react";
import { Button } from "@/components/ui/button";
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
          <Button
            key={label}
            type="button"
            onClick={onClick}
            variant={primary ? "brand" : "subtle"}
            size="pill"
            className={primary ? undefined : "font-semibold text-foreground"}
          >
            {primary && label.startsWith("Add") && (
              <Plus className="h-3.5 w-3.5 stroke-[2.5]" />
            )}
            {label}
          </Button>
        ))}
      </div>
    </div>
  );
};
