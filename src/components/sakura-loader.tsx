import type { CSSProperties } from "react";
import { cn } from "@/lib/utils";

// A sakura petal pointing up from the centre of a 100x100 box, with the
// small notch at the tip that makes it recognisable.
export const PETAL_PATH =
  "M50 52 C30 40 31 17 43 10 L50 17 L57 10 C69 17 70 40 50 52 Z";

const PETAL_ROTATIONS = [0, 72, 144, 216, 288];

const PetalShape = ({ className }: { className?: string }) => (
  <path
    d={PETAL_PATH}
    className={cn(
      "fill-pink-300 stroke-pink-500/60 dark:fill-pink-400 dark:stroke-pink-200/50",
      className,
    )}
    strokeWidth={1.5}
    strokeLinejoin="round"
  />
);

// Falling petals: horizontal position, sway distance, flip direction (+1/-1),
// size, duration, delay.
const FALLING_PETALS = [
  { left: "4%", sway: "26px", flip: -1, size: 11, duration: "6.6s", delay: "2.2s" },
  { left: "10%", sway: "30px", flip: 1, size: 14, duration: "7s", delay: "0s" },
  { left: "17%", sway: "-20px", flip: 1, size: 9, duration: "5.4s", delay: "4.6s" },
  { left: "24%", sway: "-22px", flip: -1, size: 10, duration: "5.2s", delay: "1.8s" },
  { left: "32%", sway: "24px", flip: -1, size: 15, duration: "7.6s", delay: "5.3s" },
  { left: "40%", sway: "34px", flip: 1, size: 12, duration: "8s", delay: "3.2s" },
  { left: "48%", sway: "-30px", flip: 1, size: 9, duration: "5.8s", delay: "0.5s" },
  { left: "58%", sway: "-28px", flip: -1, size: 16, duration: "6.2s", delay: "0.9s" },
  { left: "66%", sway: "22px", flip: -1, size: 10, duration: "6.9s", delay: "3.9s" },
  { left: "74%", sway: "18px", flip: 1, size: 11, duration: "5.6s", delay: "2.6s" },
  { left: "82%", sway: "-26px", flip: 1, size: 14, duration: "7.2s", delay: "1.3s" },
  { left: "90%", sway: "-14px", flip: -1, size: 13, duration: "7.4s", delay: "4.1s" },
  { left: "96%", sway: "-18px", flip: 1, size: 9, duration: "6s", delay: "5.8s" },
] as const;

const CAPTION = ["読", "み", "込", "み", "中"] as const;

interface SakuraLoaderProps {
  /** `page` fills the content area; `inline` is a compact block for a section. */
  size?: "page" | "inline";
  className?: string;
}

export const SakuraLoader = ({
  size = "page",
  className,
}: SakuraLoaderProps) => {
  const isPage = size === "page";

  return (
    <div
      role="status"
      aria-live="polite"
      className={cn(
        "flex flex-col items-center justify-center gap-4",
        isPage ? "min-h-[60vh] flex-1 py-12" : "min-h-64 py-12",
        className,
      )}
    >
      <div
        aria-hidden="true"
        className={cn(
          "relative overflow-hidden",
          isPage ? "h-56 w-72" : "h-44 w-56",
        )}
      >
        {/* Soft glow behind the flower, same family as the background blobs */}
        <div className="absolute top-1/2 left-1/2 h-32 w-32 -translate-x-1/2 -translate-y-1/2 rounded-full bg-pink-400/20 blur-2xl dark:bg-pink-500/25" />

        {/* The flower */}
        {/* Every animated part is an HTML element animating only transform and
            opacity, so the browser runs it on the GPU compositor. Animating
            elements inside an SVG would repaint it on the main thread each
            frame, and that thread is busy hydrating while this is visible. */}
        <div className="animate-sakura-pulse absolute top-1/2 left-1/2 -mt-14 -ml-14 h-28 w-28">
          <div className="animate-sakura-spin relative h-full w-full">
            {PETAL_ROTATIONS.map((angle, i) => (
              // Fixed rotation outside, bloom animation inside, so they
              // don't overwrite each other's transform
              <div
                key={angle}
                className="absolute inset-0"
                style={{ transform: `rotate(${angle}deg)` }}
              >
                <div
                  className="animate-sakura-bloom absolute inset-0"
                  style={{ "--i": i } as CSSProperties}
                >
                  <svg viewBox="0 0 100 100" className="h-full w-full">
                    <PetalShape />
                  </svg>
                </div>
              </div>
            ))}
            <div className="animate-sakura-bloom-center absolute inset-0">
              <svg viewBox="0 0 100 100" className="h-full w-full">
                <circle
                  cx={50}
                  cy={50}
                  r={6}
                  className="fill-amber-300 stroke-amber-500/60 dark:fill-amber-200 dark:stroke-amber-300/60"
                  strokeWidth={1.5}
                />
              </svg>
            </div>
          </div>
        </div>

        {/* Falling petals */}
        {FALLING_PETALS.map((petal) => (
          <span
            key={petal.left}
            className="animate-sakura-fall absolute top-0 opacity-0"
            style={
              {
                left: petal.left,
                width: petal.size,
                height: petal.size,
                "--sway": petal.sway,
                "--flip": petal.flip,
                "--dur": petal.duration,
                "--delay": petal.delay,
              } as CSSProperties
            }
          >
            <svg viewBox="0 0 100 100" className="h-full w-full">
              <PetalShape />
            </svg>
          </span>
        ))}
      </div>

      <p className="animate-sakura-appear text-center">
        <span
          aria-hidden="true"
          className="block text-sm font-medium tracking-[0.3em] text-foreground/80"
        >
          {[...CAPTION, ".", ".", "."].map((char, i) => (
            <span
              key={i}
              className="animate-sakura-bounce inline-block"
              style={{ "--i": i } as CSSProperties}
            >
              {char}
            </span>
          ))}
        </span>
        {isPage && (
          <span className="mt-1 block text-xs tracking-widest text-muted-foreground">
            Loading
          </span>
        )}
      </p>
      <span className="sr-only">Loading your anime…</span>
    </div>
  );
};
