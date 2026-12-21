"use client";

import type { ReactNode } from "react";
import { Check, Loader2, Minus, Plus } from "lucide-react";
import { useEpisodeSaveStatus } from "@/context/anime-context";
import { cn } from "@/lib/utils";

/**
 * Shows that an episode change is being saved (spinner) and was saved
 * (check mark, briefly). Subscribes per anime, so only this element
 * re-renders when the status changes.
 */
const EpisodeSaveIndicator = ({
  animeId,
  className,
}: {
  animeId: string;
  className?: string;
}) => {
  const status = useEpisodeSaveStatus(animeId);

  return (
    <span
      role="status"
      className={cn(
        "pointer-events-none flex h-3 w-3 items-center justify-center",
        className,
      )}
    >
      {status === "pending" && (
        <Loader2
          aria-hidden
          className="h-3 w-3 animate-spin text-muted-foreground"
        />
      )}
      {status === "saved" && (
        <Check
          aria-hidden
          className="h-3 w-3 text-emerald-500 animate-in fade-in zoom-in-50 duration-200"
        />
      )}
      <span className="sr-only">
        {status === "pending" ? "Saving…" : status === "saved" ? "Saved" : ""}
      </span>
    </span>
  );
};

const BUTTON_CLASS =
  "flex items-center justify-center rounded-md border border-border/60 bg-background/60 text-muted-foreground transition-all hover:border-border hover:bg-accent hover:text-foreground active:scale-95 cursor-pointer";

type AnimeEpisodeStepperProps = {
  animeId: string;
  /** Used in button labels so screen readers know which anime they change */
  animeTitle: string;
  episode: number;
  episodes: number;
  onEpisodeChange: (newEpisode: number) => void;
  className?: string;
  compact?: boolean;
  /**
   * "stacked": centred controls with a short bar below (desktop, grid).
   * "inline": full-width, bar stretches, `leading` sits left of the controls.
   */
  layout?: "stacked" | "inline";
  leading?: ReactNode;
};

export const AnimeEpisodeStepper = ({
  animeId,
  animeTitle,
  episode,
  episodes,
  onEpisodeChange,
  className,
  compact = false,
  layout = "stacked",
  leading,
}: AnimeEpisodeStepperProps) => {
  const inline = layout === "inline";
  const hasLimit = episodes > 0;
  const progressPercent = hasLimit
    ? Math.min(100, Math.max(0, Math.round((episode / episodes) * 100)))
    : 0;

  const canDecrement = episode > 0;
  const canIncrement = true;

  const handleDecrement = (e: React.MouseEvent) => {
    e.stopPropagation();
    if (canDecrement) {
      onEpisodeChange(Math.max(0, episode - 1));
    }
  };

  const handleIncrement = (e: React.MouseEvent) => {
    e.stopPropagation();
    if (canIncrement) {
      onEpisodeChange(episode + 1);
    }
  };

  return (
    <div
      className={cn(
        "flex flex-col gap-1.5",
        inline ? "w-full gap-2" : "items-center shrink-0",
        className,
      )}
    >
      <div
        className={cn(
          "flex items-center gap-2 text-xs",
          inline && "justify-between",
        )}
      >
        {inline && (
          <div className="flex min-w-0 items-center gap-2">
            {leading}
            <EpisodeSaveIndicator animeId={animeId} className="shrink-0" />
          </div>
        )}
        <div className="flex items-center gap-2">
        <button
          type="button"
          onClick={handleDecrement}
          disabled={!canDecrement}
          aria-label={`Previous episode of ${animeTitle}`}
          className={cn(
            BUTTON_CLASS,
            inline ? "h-8 w-8" : "h-6 w-6",
            !canDecrement &&
              "pointer-events-none opacity-30 hover:border-border/60 hover:bg-background/60 hover:text-muted-foreground",
          )}
        >
          <Minus className="h-3 w-3" />
        </button>

        <span className="flex items-center gap-1 font-medium tracking-tight whitespace-nowrap min-w-16 justify-center">
          <span className="font-bold text-foreground">{episode}</span>
          <span className="text-muted-foreground/60">/</span>
          <span className="text-muted-foreground">
            {hasLimit ? episodes : "?"}
          </span>
        </span>

        <button
          type="button"
          onClick={handleIncrement}
          disabled={!canIncrement}
          aria-label={`Next episode of ${animeTitle}`}
          className={cn(
            BUTTON_CLASS,
            inline ? "h-8 w-8" : "h-6 w-6",
            !canIncrement &&
              "pointer-events-none opacity-30 hover:border-border/60 hover:bg-background/60 hover:text-muted-foreground",
          )}
        >
          <Plus className="h-3 w-3" />
        </button>
        </div>
      </div>

      {/* Progress bar + save indicator (reserved slot / absolute: no layout shift) */}
      {inline ? (
        <div className="h-1.5 w-full overflow-hidden rounded-full bg-border/80 dark:bg-muted/80 shadow-inner">
          <div
            className="h-full rounded-full bg-emerald-500 transition-all duration-300"
            style={{ width: `${progressPercent}%` }}
          />
        </div>
      ) : (
        <div className="relative">
          <div
            className={cn(
              "h-1.5 w-24 sm:w-28 overflow-hidden rounded-full bg-border/80 dark:bg-muted/80 shadow-inner",
              compact && "w-20",
            )}
          >
            <div
              className="h-full rounded-full bg-emerald-500 transition-all duration-300"
              style={{ width: `${progressPercent}%` }}
            />
          </div>
          <EpisodeSaveIndicator
            animeId={animeId}
            className="absolute top-1/2 left-full ml-1 -translate-y-1/2"
          />
        </div>
      )}
    </div>
  );
};
