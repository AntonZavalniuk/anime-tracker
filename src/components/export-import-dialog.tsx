"use client";

import { useState, useRef } from "react";
import { AppDialog } from "@/components/ui/dialog";
import {
  SegmentedControl,
  type SegmentedOption,
} from "@/components/ui/segmented-control";
import {
  ArrowUpDown,
  Download,
  Upload,
  Loader2,
  CheckCircle2,
  AlertCircle,
  FileJson,
  FileSpreadsheet,
  FileText,
} from "lucide-react";
import { exportAnimeList, importAnimeList } from "@/actions/anime";
import type { AnimeStatus, ImportAnimeInput } from "@/types/anime";
import { useAnimeActions, useAnimeFilter } from "@/context/anime-context";
import { unwrapActionResult } from "@/lib/action-result";
import { getErrorMessage } from "@/lib/errors";
import { cn } from "@/lib/utils";

type ExportImportDialogProps = {
  isOpen: boolean;
  onClose: () => void;
};

type FileFormat = "json" | "csv" | "excel";

type PendingImportFile = {
  format: FileFormat;
  data: string | ArrayBuffer;
};

type RawRow = Record<string, unknown>;

const FORMAT_OPTIONS: SegmentedOption<FileFormat>[] = [
  { value: "json", label: "JSON", icon: FileJson },
  { value: "csv", label: "CSV", icon: FileText },
  { value: "excel", label: "Excel", icon: FileSpreadsheet },
];

type DuplicateMode = "skip" | "overwrite";

const DUPLICATE_MODE_OPTIONS: SegmentedOption<DuplicateMode>[] = [
  { value: "skip", label: "Skip duplicates" },
  { value: "overwrite", label: "Overwrite" },
];

const formatFromFileName = (fileName: string): FileFormat => {
  const ext = fileName.split(".").pop()?.toLowerCase();
  if (ext === "csv") return "csv";
  if (ext === "xlsx" || ext === "xls") return "excel";
  return "json";
};

const downloadBlob = (blob: Blob, filename: string) => {
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
};

const parseImportFile = async (file: PendingImportFile): Promise<RawRow[]> => {
  if (file.format === "json") {
    const parsed = JSON.parse(file.data as string);
    return Array.isArray(parsed) ? parsed : [parsed];
  }

  const XLSX = await import("xlsx");
  const workbook =
    file.format === "csv"
      ? XLSX.read(file.data as string, { type: "string" })
      : XLSX.read(new Uint8Array(file.data as ArrayBuffer), { type: "array" });

  const sheet = workbook.Sheets[workbook.SheetNames[0]];
  return XLSX.utils.sheet_to_json<RawRow>(sheet, { defval: "" });
};

const normalizeImportRows = (rows: RawRow[]): ImportAnimeInput[] => {
  const toNumber = (value: unknown) => {
    if (value === undefined || value === null || value === "") return undefined;
    const num = Number(value);
    return Number.isFinite(num) ? num : undefined;
  };

  const toText = (value: unknown) => {
    if (value === undefined || value === null) return null;
    const text = String(value).trim();
    return text ? text : null;
  };

  return rows
    .map((row): ImportAnimeInput | null => {
      const title =
        typeof row.title === "string" ? row.title.trim() : String(row.title ?? "").trim();
      if (!title) return null;

      return {
        title,
        originalTitle: toText(row.originalTitle),
        posterUrl: toText(row.posterUrl),
        season: toNumber(row.season),
        episode: toNumber(row.episode),
        episodes: toNumber(row.episodes),
        status:
          typeof row.status === "string" && row.status.trim()
            ? (row.status.trim().toUpperCase() as AnimeStatus)
            : undefined,
      };
    })
    .filter((item): item is ImportAnimeInput => item !== null);
};

export const ExportImportDialog = ({
  isOpen,
  onClose,
}: ExportImportDialogProps) => {
  const { totalCount } = useAnimeFilter();
  const { refreshList } = useAnimeActions();
  const [activeTab, setActiveTab] = useState<"export" | "import">("export");
  const [isExporting, setIsExporting] = useState(false);
  const [isImporting, setIsImporting] = useState(false);
  const [duplicateMode, setDuplicateMode] = useState<DuplicateMode>("skip");
  const [exportFormat, setExportFormat] = useState<FileFormat>("json");
  const [importFile, setImportFile] = useState<PendingImportFile | null>(null);
  const [importFileName, setImportFileName] = useState("");
  const [statusMessage, setStatusMessage] = useState<{
    type: "success" | "error";
    text: string;
  } | null>(null);

  const fileInputRef = useRef<HTMLInputElement>(null);

  const handleExport = async () => {
    setIsExporting(true);
    setStatusMessage(null);
    try {
      const data = await exportAnimeList();
      const today = new Date().toISOString().split("T")[0];

      if (exportFormat === "json") {
        const jsonString = JSON.stringify(data, null, 2);
        downloadBlob(
          new Blob([jsonString], { type: "application/json" }),
          `anitracker-backup-${today}.json`,
        );
      } else {
        const XLSX = await import("xlsx");
        const worksheet = XLSX.utils.json_to_sheet(data);

        if (exportFormat === "csv") {
          const csv = XLSX.utils.sheet_to_csv(worksheet);
          downloadBlob(
            new Blob([csv], { type: "text/csv;charset=utf-8;" }),
            `anitracker-backup-${today}.csv`,
          );
        } else {
          const workbook = XLSX.utils.book_new();
          XLSX.utils.book_append_sheet(workbook, worksheet, "Anime");
          const excelBuffer = XLSX.write(workbook, {
            bookType: "xlsx",
            type: "array",
          });
          downloadBlob(
            new Blob([excelBuffer], {
              type: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
            }),
            `anitracker-backup-${today}.xlsx`,
          );
        }
      }

      setStatusMessage({
        type: "success",
        text: `Successfully exported ${data.length} anime titles.`,
      });
    } catch (err) {
      setStatusMessage({
        type: "error",
        text: getErrorMessage(err, "Failed to export data"),
      });
    } finally {
      setIsExporting(false);
    }
  };

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    const format = formatFromFileName(file.name);
    setImportFileName(file.name);
    setStatusMessage(null);

    const reader = new FileReader();
    reader.onload = (event) => {
      const result = event.target?.result;
      if (result) {
        setImportFile({ format, data: result });
      }
    };

    if (format === "excel") {
      reader.readAsArrayBuffer(file);
    } else {
      reader.readAsText(file);
    }
  };

  const handleImport = async () => {
    if (!importFile) {
      setStatusMessage({
        type: "error",
        text: "Please select a JSON, CSV, or Excel file to import.",
      });
      return;
    }

    setIsImporting(true);
    setStatusMessage(null);

    try {
      const rows = await parseImportFile(importFile);
      const items = normalizeImportRows(rows);

      if (items.length === 0) {
        throw new Error("No valid items found in the file.");
      }

      const res = await unwrapActionResult(
        importAnimeList(items, duplicateMode),
      );
      await refreshList();

      setStatusMessage({
        type: "success",
        text: `Import completed! Created: ${res.createdCount}, Updated: ${res.updatedCount}, Skipped: ${res.skippedCount}.`,
      });
      setImportFile(null);
      setImportFileName("");
      if (fileInputRef.current) {
        fileInputRef.current.value = "";
      }
    } catch (err) {
      setStatusMessage({
        type: "error",
        text: getErrorMessage(err, "Invalid or unsupported file format"),
      });
    } finally {
      setIsImporting(false);
    }
  };

  return (
    <AppDialog
      open={isOpen}
      onClose={onClose}
      size="md"
      icon={ArrowUpDown}
      title="Export / Import"
    >

      {/* Tabs */}
      <div className="mt-4 flex rounded-xl border border-border/60 bg-background/50 p-1">
        <button
          type="button"
          onClick={() => {
            setActiveTab("export");
            setStatusMessage(null);
          }}
          className={cn(
            "flex-1 rounded-lg py-1.5 text-xs font-medium transition-all",
            activeTab === "export"
              ? "bg-accent text-foreground shadow-xs font-semibold"
              : "text-muted-foreground hover:text-foreground",
          )}
        >
          Export
        </button>
        <button
          type="button"
          onClick={() => {
            setActiveTab("import");
            setStatusMessage(null);
          }}
          className={cn(
            "flex-1 rounded-lg py-1.5 text-xs font-medium transition-all",
            activeTab === "import"
              ? "bg-accent text-foreground shadow-xs font-semibold"
              : "text-muted-foreground hover:text-foreground",
          )}
        >
          Import
        </button>
      </div>

      {statusMessage && (
        <div
          className={cn(
            "mt-4 flex items-center gap-2 rounded-xl border p-3 text-xs font-medium",
            statusMessage.type === "success"
              ? "border-emerald-500/20 bg-emerald-500/10 text-emerald-600 dark:text-emerald-400"
              : "border-destructive/20 bg-destructive/10 text-destructive",
          )}
        >
          {statusMessage.type === "success" ? (
            <CheckCircle2 className="h-4 w-4 shrink-0" />
          ) : (
            <AlertCircle className="h-4 w-4 shrink-0" />
          )}
          <span>{statusMessage.text}</span>
        </div>
      )}

      {activeTab === "export" ? (
        <div className="mt-5 space-y-4">
          <div className="rounded-xl border border-border/60 bg-background/40 p-4">
            <p className="text-xs text-muted-foreground">
              Download all your tracked anime (currently{" "}
              <span className="font-semibold text-foreground">
                {totalCount}
              </span>{" "}
              titles) as a backup file.
            </p>
          </div>

          {/* Format selector */}
          <div className="space-y-1.5">
            <p className="text-xs font-medium text-muted-foreground">
              File format
            </p>
            <SegmentedControl
              aria-label="File format"
              options={FORMAT_OPTIONS}
              value={exportFormat}
              onChange={setExportFormat}
            />
          </div>

          <button
            type="button"
            onClick={handleExport}
            disabled={isExporting || totalCount === 0}
            className="flex w-full items-center justify-center gap-2 rounded-xl bg-linear-to-r from-indigo-600 to-purple-600 px-4 py-2.5 text-xs font-semibold text-white shadow-md shadow-indigo-500/20 transition-all hover:from-indigo-500 hover:to-purple-500 active:scale-95 disabled:opacity-60 cursor-pointer"
          >
            {isExporting ? (
              <Loader2 className="h-4 w-4 animate-spin" />
            ) : (
              <Download className="h-4 w-4" />
            )}
            <span>
              Download{" "}
              {FORMAT_OPTIONS.find((f) => f.value === exportFormat)?.label}{" "}
              Backup
            </span>
          </button>
        </div>
      ) : (
        <div className="mt-4 space-y-4">
          <input
            ref={fileInputRef}
            type="file"
            accept=".json,.csv,.xlsx,.xls,application/json,text/csv,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet,application/vnd.ms-excel"
            onChange={handleFileChange}
            className="hidden"
          />

          <div
            onClick={() => fileInputRef.current?.click()}
            className="flex cursor-pointer flex-col items-center justify-center rounded-xl border border-dashed border-border/80 bg-background/30 p-4 text-center transition-colors hover:border-indigo-500/60 hover:bg-indigo-500/5"
          >
            <Upload className="h-6 w-6 text-muted-foreground" />
            <span className="mt-2 text-xs font-medium text-foreground">
              {importFileName
                ? importFileName
                : "Select JSON, CSV, or Excel file to import"}
            </span>
            <span className="text-[11px] text-muted-foreground">
              Click to browse files
            </span>
          </div>

          {/* Duplicate Handling */}
          <div className="space-y-1.5">
            <p className="text-xs font-medium text-muted-foreground">
              Duplicates strategy
            </p>
            <SegmentedControl
              aria-label="Duplicates strategy"
              options={DUPLICATE_MODE_OPTIONS}
              value={duplicateMode}
              onChange={setDuplicateMode}
            />
          </div>

          <button
            type="button"
            onClick={handleImport}
            disabled={isImporting || !importFile}
            className="flex w-full items-center justify-center gap-2 rounded-xl bg-linear-to-r from-indigo-600 to-purple-600 px-4 py-2.5 text-xs font-semibold text-white shadow-md shadow-indigo-500/20 transition-all hover:from-indigo-500 hover:to-purple-500 active:scale-95 disabled:opacity-60 cursor-pointer"
          >
            {isImporting ? (
              <Loader2 className="h-4 w-4 animate-spin" />
            ) : (
              <FileText className="h-4 w-4" />
            )}
            <span>Import Titles</span>
          </button>
        </div>
      )}
    </AppDialog>
  );
};
