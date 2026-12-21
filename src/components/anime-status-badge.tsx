import { cn } from "@/lib/utils";
import type { AnimeStatus } from "@/types/anime";
import { ANIME_STATUS_CONFIG } from "@/constants/anime";

type AnimeStatusBadgeProps = {
  status: AnimeStatus;
  variant?: "badge" | "card" | "dot";
  className?: string;
};

export const AnimeStatusBadge = ({
  status,
  variant = "badge",
  className,
}: AnimeStatusBadgeProps) => {
  const config = ANIME_STATUS_CONFIG[status] ?? ANIME_STATUS_CONFIG.AIRING;

  if (variant === "dot") {
    return (
      <span
        className={cn(
          "inline-flex items-center gap-1.5 text-xs font-medium text-muted-foreground",
          className,
        )}
      >
        <span
          className={cn(
            "inline-block h-2 w-2 rounded-full shrink-0",
            config.dotClass,
          )}
        />
        <span>{config.label}</span>
      </span>
    );
  }

  if (variant === "card") {
    return (
      <span
        className={cn(
          "inline-flex items-center gap-1.5 rounded-full border border-white/15 bg-black/70 px-2.5 py-0.5 text-xs font-medium text-white shadow-sm",
          className,
        )}
      >
        <span
          className={cn(
            "inline-block h-2 w-2 rounded-full shrink-0 shadow-xs",
            config.dotClass,
          )}
        />
        <span>{config.label}</span>
      </span>
    );
  }

  return (
    <span
      className={cn(
        "inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-xs font-medium shadow-xs",
        config.badgeClass,
        className,
      )}
    >
      <span
        className={cn(
          "inline-block h-2 w-2 rounded-full shrink-0",
          config.dotClass,
        )}
      />
      <span>{config.label}</span>
    </span>
  );
};
