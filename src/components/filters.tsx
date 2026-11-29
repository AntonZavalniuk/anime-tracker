"use client";

import { Menu } from "@base-ui/react/menu";
import {
  LayoutGrid,
  LayoutList,
  ArrowUpDown,
  ArrowDownWideNarrow,
  Settings,
  Plus,
  MoreHorizontal,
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
  "h-9 inline-flex items-center gap-1.5 rounded-full border border-border/60 bg-background/50 px-3.5 text-xs font-medium text-foreground shadow-xs transition-all hover:bg-accent hover:border-border active:scale-95 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500/50";

const MENU_ITEM_CLASS =
  "flex cursor-pointer items-center gap-2 rounded-lg px-2.5 py-2 text-xs font-medium text-foreground outline-none data-highlighted:bg-accent";

const VIEW_MODE_BUTTONS = [
  { value: "TABLE", label: "Table view", icon: LayoutList },
  { value: "GRID", label: "Grid view", icon: LayoutGrid },
] as const satisfies readonly {
  value: ViewMode;
  label: string;
  icon: typeof LayoutList;
}[];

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
    <div className="flex flex-col gap-3.5 lg:flex-row lg:items-center lg:justify-between">
      {/* Status Filter Tabs (Scrollable on mobile) */}
      <div
        role="group"
        aria-label="Filter by status"
        className="flex items-center gap-2 overflow-x-auto pb-1 lg:pb-0 scrollbar-none"
      >
        {STATUS_FILTER_TABS.map((tab) => (
          <button
            key={tab.value}
            type="button"
            onClick={() => onStatusChange(tab.value)}
            aria-pressed={status === tab.value}
            className={cn(
              "h-9 shrink-0 inline-flex items-center rounded-full border border-border/60 px-3.5 text-xs font-medium text-muted-foreground transition-all hover:text-foreground cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500/50",
              status === tab.value &&
                "border-indigo-500/40 bg-indigo-500/10 text-indigo-600 dark:text-indigo-400 font-semibold shadow-xs",
            )}
          >
            {tab.label}
            <span className="ml-1.5 text-muted-foreground/70">
              {statusCounts[tab.value]}
            </span>
          </button>
        ))}
      </div>

      {/* Action Toolbar */}
      <div className="flex flex-wrap items-center gap-2 sm:gap-2.5">
        {/* Sort */}
        <label className="relative h-9 inline-flex items-center rounded-full border border-border/60 bg-background/50 pl-3 shadow-xs transition-all hover:border-border focus-within:ring-2 focus-within:ring-indigo-500/50">
          <ArrowDownWideNarrow
            aria-hidden
            className="h-3.5 w-3.5 shrink-0 text-muted-foreground"
          />
          <span className="sr-only">Sort by</span>
          <select
            value={sort}
            onChange={(e) => onSortChange(e.target.value as AnimeSort)}
            className="h-full cursor-pointer appearance-none bg-transparent pr-3.5 pl-1.5 text-xs font-medium text-foreground outline-none"
          >
            {SORT_OPTIONS.map((option) => (
              <option key={option.value} value={option.value}>
                {option.label}
              </option>
            ))}
          </select>
        </label>

        {/* View Mode Switcher */}
        <div
          role="group"
          aria-label="View mode"
          className="h-9 inline-flex items-center gap-1 rounded-full border border-border/60 bg-background/50 px-1 shadow-xs"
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

        {/* Secondary actions: buttons on larger screens… */}
        <button
          type="button"
          onClick={onOpenExportImport}
          title="Export / Import anime list"
          className={cn(TOOLBAR_BUTTON_CLASS, "hidden sm:inline-flex")}
        >
          <ArrowUpDown className="h-3.5 w-3.5 text-indigo-500 shrink-0" />
          <span>Export / Import</span>
        </button>

        <button
          type="button"
          onClick={onOpenTableSettings}
          title="Table Settings"
          className={cn(TOOLBAR_BUTTON_CLASS, "hidden sm:inline-flex")}
        >
          <Settings className="h-3.5 w-3.5 text-muted-foreground shrink-0" />
          <span>Table Settings</span>
        </button>

        {/* …and a compact menu on phones so the toolbar fits on one line */}
        <Menu.Root>
          <Menu.Trigger
            aria-label="More actions"
            className={cn(TOOLBAR_BUTTON_CLASS, "w-9 justify-center px-0 sm:hidden")}
          >
            <MoreHorizontal className="h-4 w-4" />
          </Menu.Trigger>
          <Menu.Portal>
            <Menu.Positioner sideOffset={6} align="end" className="z-50">
              <Menu.Popup className="min-w-44 rounded-xl border border-border/60 bg-card/95 p-1.5 shadow-2xl backdrop-blur-xl outline-none">
                <Menu.Item className={MENU_ITEM_CLASS} onClick={onOpenExportImport}>
                  <ArrowUpDown className="h-3.5 w-3.5 text-indigo-500" />
                  Export / Import
                </Menu.Item>
                <Menu.Item className={MENU_ITEM_CLASS} onClick={onOpenTableSettings}>
                  <Settings className="h-3.5 w-3.5 text-muted-foreground" />
                  Table Settings
                </Menu.Item>
              </Menu.Popup>
            </Menu.Positioner>
          </Menu.Portal>
        </Menu.Root>

        {/* Add Anime Button */}
        <button
          type="button"
          onClick={onOpenAdd}
          title="Add anime"
          className="h-9 inline-flex items-center gap-1.5 rounded-full bg-linear-to-r from-indigo-600 via-purple-600 to-indigo-600 px-4 text-xs font-semibold text-white shadow-md shadow-indigo-500/20 transition-all hover:shadow-indigo-500/35 hover:scale-102 active:scale-95 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500/50"
        >
          <Plus className="h-3.5 w-3.5 stroke-[2.5] shrink-0" />
          <span>Add anime</span>
        </button>
      </div>
    </div>
  );
};
