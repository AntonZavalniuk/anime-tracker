"use client";

import { Menu } from "@base-ui/react/menu";
import { Check, ChevronDown } from "lucide-react";
import { cn } from "@/lib/utils";
import { ANIME_STATUS_CONFIG } from "@/constants/anime";
import type { FilterableAnime } from "@/types/anime";

/** The season being shown is always highlighted in blue, even when alone. */
const PILL_CLASS =
  "inline-flex shrink-0 items-center gap-1 rounded-md border border-sky-500 bg-sky-500 px-1.5 py-0.5 text-[11px] font-bold text-white shadow-sm";

const MENU_ITEM_CLASS =
  "flex cursor-pointer items-center gap-2.5 rounded-lg px-2.5 py-2 text-xs font-medium text-foreground outline-none data-highlighted:bg-accent";

type AnimeSeasonPickerProps = {
  seasons: FilterableAnime[];
  selectedId: string;
  onSelect: (id: string) => void;
  className?: string;
};

/**
 * Current season of an anime as one blue pill. With several seasons it opens
 * a list to switch between them, so every row looks the same however many
 * seasons the anime has.
 */
export const AnimeSeasonPicker = ({
  seasons,
  selectedId,
  onSelect,
  className,
}: AnimeSeasonPickerProps) => {
  const selected = seasons.find((s) => s.id === selectedId) ?? seasons[0];
  const label = `S${selected.season || 1}`;

  if (seasons.length === 1) {
    return <span className={cn(PILL_CLASS, className)}>{label}</span>;
  }

  // Latest season first: the fresh one is the one you usually need
  const list = [...seasons].sort((a, b) => b.season - a.season);

  return (
    <div className={cn("flex shrink-0 items-center gap-1.5", className)}>
      <Menu.Root>
        <Menu.Trigger
          aria-label={`Season ${selected.season || 1} of ${seasons.length}, change season`}
          className={cn(
            PILL_CLASS,
            "cursor-pointer transition-all hover:bg-sky-600 active:scale-95 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-500/50",
          )}
        >
          {label}
          <ChevronDown aria-hidden className="h-3 w-3 stroke-[3]" />
        </Menu.Trigger>
        <Menu.Portal>
          <Menu.Positioner sideOffset={6} align="start" className="z-50">
            <Menu.Popup className="min-w-52 rounded-xl border border-border/60 bg-card/95 p-1.5 shadow-2xl backdrop-blur-xl outline-none">
              {list.map((s) => {
                const isSelected = s.id === selectedId;
                const config = ANIME_STATUS_CONFIG[s.status];
                return (
                  <Menu.Item
                    key={s.id}
                    className={cn(
                      MENU_ITEM_CLASS,
                      !isSelected && s.status === "COMPLETED" && "opacity-60",
                    )}
                    onClick={() => onSelect(s.id)}
                  >
                    <span className="flex h-3.5 w-3.5 shrink-0 items-center justify-center text-sky-500">
                      {isSelected && <Check className="h-3.5 w-3.5 stroke-3" />}
                    </span>
                    <span className="w-6 font-bold">S{s.season || 1}</span>
                    <span className="flex items-center gap-1.5 text-muted-foreground">
                      <span
                        aria-hidden
                        className={cn("h-1.5 w-1.5 rounded-full", config.dotClass)}
                      />
                      {config.label}
                    </span>
                    <span className="ml-auto pl-3 tabular-nums text-muted-foreground/80">
                      {s.episode}/{s.episodes > 0 ? s.episodes : "?"}
                    </span>
                  </Menu.Item>
                );
              })}
            </Menu.Popup>
          </Menu.Positioner>
        </Menu.Portal>
      </Menu.Root>

    </div>
  );
};
