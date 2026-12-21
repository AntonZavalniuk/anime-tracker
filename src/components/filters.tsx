"use client";

import {
  LayoutGrid,
  LayoutList,
  ArrowUpDown,
  ArrowDownWideNarrow,
  ChevronDown,
  Settings,
  Plus,
} from "lucide-react";
import { cn } from "@/lib/utils";
import type {
  AnimeCounts,
  AnimeSort,
  StatusFilter,
  ViewMode,
} from "@/types/anime";
import { SORT_OPTIONS, STATUS_FILTER_TABS } from "@/constants/anime";

type FiltersProps = {
  status: StatusFilter;
  onStatusChange: (status: StatusFilter) => void;
  statusCounts: AnimeCounts;
  sort: AnimeSort;
  onSortChange: (sort: AnimeSort) => void;
  viewMode: ViewMode;
  onViewModeChange: (mode: ViewMode) => void;
  onOpenAdd: () => void;
  onOpenExportImport: () => void;
  onOpenTableSettings: () => void;
};

const TOOLBAR_BUTTON_CLASS =
  "h-9 inline-flex items-center justify-center gap-1.5 rounded-full border border-border/60 bg-background/50 px-3.5 text-xs font-medium text-foreground shadow-xs transition-all hover:bg-accent hover:border-border active:scale-95 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500/50";

const VIEW_MODE_BUTTONS = [
  { value: "TABLE", label: "Table view", icon: LayoutList },
  { value: "GRID", label: "Grid view", icon: LayoutGrid },
] as const satisfies readonly {
  value: ViewMode;
  label: string;
  icon: typeof LayoutList;
}[];

type ViewModeSwitchProps = {
  viewMode: ViewMode;
  onViewModeChange: (mode: ViewMode) => void;
  className?: string;
};

const ViewModeSwitch = ({
  viewMode,
  onViewModeChange,
  className,
}: ViewModeSwitchProps) => (
  <div
    role="group"
    aria-label="View mode"
    className={cn(
      "h-9 shrink-0 items-center gap-1 rounded-full border border-border/60 bg-background/50 px-1 shadow-xs",
      className,
    )}
  >
    {VIEW_MODE_BUTTONS.map(({ value, label, icon: Icon }) => (
      <button
        key={value}
        type="button"
        onClick={() => onViewModeChange(value)}
        aria-pressed={viewMode === value}
        aria-label={label}
        title={label}
        className={cn(
          "flex h-7 w-7 items-center justify-center rounded-full text-muted-foreground transition-all active:scale-95 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500/50",
          viewMode === value &&
            "bg-linear-to-tr from-indigo-600 to-purple-600 text-white shadow-xs",
        )}
      >
        <Icon className="h-3.5 w-3.5" />
      </button>
    ))}
  </div>
);

/** Shorter names for the phone toolbar, where the sort shares a row with tabs */
const SHORT_SORT_LABELS: Record<AnimeSort, string> = {
  title: "Title",
  updated: "Updated",
};

type SortSelectProps = {
  sort: AnimeSort;
  onSortChange: (sort: AnimeSort) => void;
  compact?: boolean;
  className?: string;
};

/**
 * Invisible native select over a pill that shows only the chosen option, so
 * the pill is as wide as its text and tapping still opens the native picker.
 */
const SortSelect = ({
  sort,
  onSortChange,
  compact = false,
  className,
}: SortSelectProps) => {
  const label = compact
    ? SHORT_SORT_LABELS[sort]
    : (SORT_OPTIONS.find((option) => option.value === sort)?.label ?? "Sort");

  return (
    <label
      className={cn(
        "relative h-9 shrink-0 items-center gap-1.5 rounded-full border border-border/60 bg-background/50 text-xs font-medium text-foreground shadow-xs transition-all hover:border-border focus-within:ring-2 focus-within:ring-indigo-500/50",
        compact ? "gap-1 px-2.5" : "px-3.5",
        className,
      )}
    >
      <ArrowDownWideNarrow
        aria-hidden
        className="h-3.5 w-3.5 shrink-0 text-muted-foreground"
      />
      <span aria-hidden>{label}</span>
      {!compact && (
        <ChevronDown
          aria-hidden
          className="h-3 w-3 shrink-0 text-muted-foreground"
        />
      )}
      <select
        value={sort}
        onChange={(e) => onSortChange(e.target.value as AnimeSort)}
        aria-label="Sort by"
        className="absolute inset-0 h-full w-full cursor-pointer appearance-none opacity-0"
      >
        {SORT_OPTIONS.map((option) => (
          <option key={option.value} value={option.value}>
            {option.label}
          </option>
        ))}
      </select>
    </label>
  );
};

export const Filters = ({
  status,
  onStatusChange,
  statusCounts,
  sort,
  onSortChange,
  viewMode,
  onViewModeChange,
  onOpenAdd,
  onOpenExportImport,
  onOpenTableSettings,
}: FiltersProps) => {
  return (
    <div className="flex flex-col gap-2.5 sm:gap-3.5 lg:flex-row lg:items-center lg:justify-between">
      {/* Status tabs; on phones sort + view switcher sit at the right end */}
      <div className="flex items-center justify-between gap-1.5 sm:gap-2">
        <div
          role="group"
          aria-label="Filter by status"
          className="flex min-w-0 items-center gap-1.5 sm:gap-2 overflow-x-auto scrollbar-none"
        >
          {STATUS_FILTER_TABS.map((tab) => (
            <button
              key={tab.value}
              type="button"
              onClick={() => onStatusChange(tab.value)}
              aria-pressed={status === tab.value}
              className={cn(
                "h-9 shrink-0 inline-flex items-center rounded-full border border-border/60 px-3 sm:px-3.5 text-xs font-medium text-muted-foreground transition-all hover:text-foreground cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500/50",
                status === tab.value &&
                  "border-indigo-500/40 bg-indigo-500/10 text-indigo-600 dark:text-indigo-400 font-semibold shadow-xs",
              )}
            >
              {tab.label}
              <span className="ml-1 sm:ml-1.5 text-muted-foreground/70">
                {statusCounts[tab.value]}
              </span>
            </button>
          ))}
        </div>
        <div className="flex shrink-0 items-center gap-1.5 sm:hidden">
          <SortSelect sort={sort} onSortChange={onSortChange} compact className="flex" />
          <ViewModeSwitch
            viewMode={viewMode}
            onViewModeChange={onViewModeChange}
            className="flex"
          />
        </div>
      </div>

      {/* Phones: [export][settings] / [add]. sm+: one wrapped row */}
      <div className="grid grid-cols-2 gap-2 sm:flex sm:flex-wrap sm:items-center sm:gap-2.5">
        <SortSelect
          sort={sort}
          onSortChange={onSortChange}
          className="hidden sm:inline-flex"
        />

        <ViewModeSwitch
          viewMode={viewMode}
          onViewModeChange={onViewModeChange}
          className="hidden sm:inline-flex"
        />


        <button
          type="button"
          onClick={onOpenExportImport}
          title="Export / Import anime list"
          className={TOOLBAR_BUTTON_CLASS}
        >
          <ArrowUpDown className="h-3.5 w-3.5 text-indigo-500 shrink-0" />
          <span className="truncate">Export / Import</span>
        </button>

        <button
          type="button"
          onClick={onOpenTableSettings}
          title="Table Settings"
          className={TOOLBAR_BUTTON_CLASS}
        >
          <Settings className="h-3.5 w-3.5 text-muted-foreground shrink-0" />
          <span className="truncate">Table Settings</span>
        </button>

        {/* Add anime: calm on phones (rare action), gradient from sm */}
        <button
          type="button"
          onClick={onOpenAdd}
          title="Add anime"
          className="col-span-2 h-9 min-w-0 inline-flex items-center justify-center gap-1.5 rounded-full border border-indigo-500/40 bg-indigo-500/10 px-4 text-xs font-semibold text-indigo-600 dark:text-indigo-400 shadow-xs transition-all active:scale-95 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500/50 sm:order-last sm:border-transparent sm:bg-linear-to-r sm:from-indigo-600 sm:via-purple-600 sm:to-indigo-600 sm:text-white sm:dark:text-white sm:shadow-md sm:shadow-indigo-500/20 sm:hover:shadow-indigo-500/35 sm:hover:scale-102"
        >
          <Plus className="h-3.5 w-3.5 stroke-[2.5] shrink-0" />
          <span className="truncate">Add anime</span>
        </button>
      </div>
    </div>
  );
};
