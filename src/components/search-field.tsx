"use client";

import { Search, X } from "lucide-react";
import { Input } from "@/components/ui/input";
import { useEffect, useRef } from "react";
import { isTypingTarget, useIsMac } from "@/lib/dom";

interface SearchFieldProps {
  value: string;
  onChange: (value: string) => void;
}

export const SearchField = ({ value, onChange }: SearchFieldProps) => {
  const inputRef = useRef<HTMLInputElement>(null);
  const isMac = useIsMac();

  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (document.activeElement === inputRef.current) return;

      const isCommandK = e.key === "k" && (e.metaKey || e.ctrlKey);
      // Plain "/" must keep working while typing in other fields (e.g. URLs)
      const isSlash = e.key === "/" && !isTypingTarget(e.target);

      if (isCommandK || isSlash) {
        e.preventDefault();
        inputRef.current?.focus();
      }
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, []);

  return (
    <div className="relative flex-1 min-w-60">
      <div className="pointer-events-none absolute inset-y-0 left-0 flex items-center pl-3.5 text-muted-foreground">
        <Search className="h-4 w-4" />
      </div>
      <Input
        ref={inputRef}
        type="text"
        value={value}
        onChange={(event) => onChange(event.target.value)}
        placeholder="Search by title or original title..."
        aria-label="Search anime"
        aria-keyshortcuts={isMac ? "Meta+K /" : "Control+K /"}
        className="h-12 w-full rounded-xl border-border/70 bg-card/60 pl-10 pr-20 text-base sm:text-sm shadow-sm backdrop-blur-md transition-all focus:border-indigo-500/80 focus:bg-background focus:ring-4 focus:ring-indigo-500/15"
      />
      <div className="absolute inset-y-0 right-0 flex items-center pr-3 gap-1">
        {value ? (
          <button
            type="button"
            onClick={() => {
              onChange("");
              inputRef.current?.focus();
            }}
            className="cursor-pointer rounded-md p-1 text-muted-foreground hover:bg-accent hover:text-foreground transition-colors"
            title="Clear"
            aria-label="Clear search"
          >
            <X className="h-3.5 w-3.5" />
          </button>
        ) : (
          <kbd className="hidden sm:inline-flex items-center gap-0.5 rounded border border-border/80 bg-muted/80 px-1.5 py-0.5 font-mono text-[10px] font-medium text-muted-foreground">
            {isMac ? <span className="text-[9px]">⌘</span> : "Ctrl "}K
          </kbd>
        )}
      </div>
    </div>
  );
};
