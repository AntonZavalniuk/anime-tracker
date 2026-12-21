"use client";

import { useEffect, useState } from "react";
import { SearchField } from "@/components/search-field";
import { Filters } from "@/components/filters";
import { AnimeDialog } from "@/components/anime-dialog";
import { ExportImportDialog } from "@/components/export-import-dialog";
import { TableSettingsDialog } from "@/components/table-settings-dialog";
import {
  useAnimeActions,
  useAnimeFilter,
  useTableSettings,
} from "@/context/anime-context";

const SEARCH_DEBOUNCE_MS = 300;

/**
 * Owns the raw input value so typing re-renders only this field; the list is
 * refetched once the user pauses.
 */
const DebouncedSearchField = () => {
  const { setSearchQuery } = useAnimeActions();
  const { searchQuery: urlQuery } = useAnimeFilter();

  const [query, setQuery] = useState(urlQuery);
  // Last value this field sent to the URL
  const [sentQuery, setSentQuery] = useState(urlQuery);
  const [prevUrlQuery, setPrevUrlQuery] = useState(urlQuery);

  // The URL changed from elsewhere (back/forward, "Clear search" button):
  // show that value. Our own updates are ignored so typing is never undone.
  if (urlQuery !== prevUrlQuery) {
    setPrevUrlQuery(urlQuery);
    if (urlQuery !== sentQuery) {
      setQuery(urlQuery);
      setSentQuery(urlQuery);
    }
  }

  useEffect(() => {
    if (query === sentQuery) return;
    const timer = setTimeout(() => {
      setSentQuery(query);
      setSearchQuery(query);
    }, SEARCH_DEBOUNCE_MS);
    return () => clearTimeout(timer);
  }, [query, sentQuery, setSearchQuery]);

  return <SearchField value={query} onChange={setQuery} />;
};

export const FilterControls = () => {
  const { status, statusCounts, sort } = useAnimeFilter();
  const { setStatus, setSort } = useAnimeActions();
  const { viewMode, setViewMode } = useTableSettings();

  const [isAddOpen, setIsAddOpen] = useState(false);
  const [isExportImportOpen, setIsExportImportOpen] = useState(false);
  const [isTableSettingsOpen, setIsTableSettingsOpen] = useState(false);

  return (
    <div className="space-y-3 sm:space-y-4 rounded-2xl border border-border/60 bg-card/40 p-4 sm:p-5 backdrop-blur-xl shadow-lg transition-all">
      {/* Search Input across the full row */}
      <div className="w-full">
        <DebouncedSearchField />
      </div>

      {/* Status Filter Tabs & Action Toolbar */}
      <Filters
        status={status}
        onStatusChange={setStatus}
        statusCounts={statusCounts}
        sort={sort}
        onSortChange={setSort}
        viewMode={viewMode}
        onViewModeChange={setViewMode}
        onOpenAdd={() => setIsAddOpen(true)}
        onOpenExportImport={() => setIsExportImportOpen(true)}
        onOpenTableSettings={() => setIsTableSettingsOpen(true)}
      />

      {/* Modals */}
      <AnimeDialog isOpen={isAddOpen} onClose={() => setIsAddOpen(false)} />
      <ExportImportDialog
        isOpen={isExportImportOpen}
        onClose={() => setIsExportImportOpen(false)}
      />
      <TableSettingsDialog
        isOpen={isTableSettingsOpen}
        onClose={() => setIsTableSettingsOpen(false)}
      />
    </div>
  );
};
