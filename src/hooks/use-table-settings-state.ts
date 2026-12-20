"use client";

import { useCallback, useMemo, useState, useTransition } from "react";
import { updateTableSettings } from "@/actions/table-settings";
import type { TableSettingsContextValue } from "@/context/anime-contexts";
import { unwrapActionResult } from "@/lib/action-result";
import { getErrorMessage } from "@/lib/errors";
import { toast } from "@/lib/toast";
import type { TableSettings } from "@/types/anime";

type TableSettingsInput = Parameters<typeof updateTableSettings>[0];

/**
 * Table settings (view mode, columns). The UI shows a change immediately and
 * the save runs in the background; a failed save only shows an error toast.
 */
export const useTableSettingsState = (
  initial: TableSettings,
): TableSettingsContextValue => {
  const [viewMode, setViewModeState] = useState(initial.viewMode);
  const [showOriginalTitle, setShowOriginalTitleState] = useState(
    initial.showOriginalTitle,
  );
  const [showPosterInTableRow, setShowPosterInTableRowState] = useState(
    initial.showPosterInTableRow,
  );
  const [, startTransition] = useTransition();

  // Persists a table setting; the UI already shows the new value
  const saveTableSettings = useCallback((input: TableSettingsInput) => {
    startTransition(async () => {
      try {
        await unwrapActionResult(updateTableSettings(input));
      } catch (err) {
        toast.error(getErrorMessage(err, "Failed to save table settings."));
      }
    });
  }, []);

  const setViewMode = useCallback(
    (mode: TableSettings["viewMode"]) => {
      setViewModeState(mode);
      saveTableSettings({ viewMode: mode });
    },
    [saveTableSettings],
  );

  const setShowOriginalTitle = useCallback(
    (show: boolean) => {
      setShowOriginalTitleState(show);
      saveTableSettings({ showOriginalTitle: show });
    },
    [saveTableSettings],
  );

  const setShowPosterInTableRow = useCallback(
    (show: boolean) => {
      setShowPosterInTableRowState(show);
      saveTableSettings({ showPosterInTableRow: show });
    },
    [saveTableSettings],
  );

  return useMemo(
    () => ({
      viewMode,
      setViewMode,
      showOriginalTitle,
      setShowOriginalTitle,
      showPosterInTableRow,
      setShowPosterInTableRow,
    }),
    [
      viewMode,
      setViewMode,
      showOriginalTitle,
      setShowOriginalTitle,
      showPosterInTableRow,
      setShowPosterInTableRow,
    ],
  );
};
