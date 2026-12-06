import { useId } from "react";
import { cn } from "@/lib/utils";

// A chōchin (paper lantern) in a 120x130 box: lacquered caps, a red body with
// bamboo ribs and the kanji 「灯」 ("light").
const BODY_PATH = "M40 9 C8 31 8 99 40 121 L80 121 C112 99 112 31 80 9 Z";

// Rib height and half-width, following the curve of the body
const RIBS = [
  { y: 21, halfWidth: 32 },
  { y: 35, halfWidth: 39 },
  { y: 49, halfWidth: 43 },
  { y: 65, halfWidth: 44 },
  { y: 81, halfWidth: 43 },
  { y: 95, halfWidth: 39 },
  { y: 109, halfWidth: 32 },
] as const;

interface PaperLanternProps {
  lit: boolean;
  className?: string;
}

export const PaperLantern = ({ lit, className }: PaperLanternProps) => {
  // useId returns ":r1:"; colons are awkward inside url(#...)
  const glowId = useId().replace(/:/g, "");

  return (
    <svg viewBox="0 0 120 130" aria-hidden="true" className={className}>
      <defs>
        <radialGradient id={glowId} cx="50%" cy="50%" r="55%">
          <stop offset="0%" stopColor="#fff6c2" />
          <stop offset="45%" stopColor="#ffb84d" stopOpacity={0.9} />
          <stop offset="100%" stopColor="#ff6a2b" stopOpacity={0.6} />
        </radialGradient>
      </defs>

      <path d={BODY_PATH} className="fill-red-600 dark:fill-red-500" />

      {/* Light from the candle inside; only its opacity changes */}
      <path
        d={BODY_PATH}
        fill={`url(#${glowId})`}
        className={cn(
          "transition-opacity duration-500 motion-reduce:transition-none",
          lit ? "animate-lantern-lit opacity-100" : "opacity-0",
        )}
      />

      {RIBS.map(({ y, halfWidth }) => (
        <path
          key={y}
          d={`M${60 - halfWidth} ${y} Q60 ${y + 5} ${60 + halfWidth} ${y}`}
          fill="none"
          strokeWidth={1.5}
          className="stroke-red-900/55"
        />
      ))}

      <text
        x={60}
        y={76}
        textAnchor="middle"
        fontSize={34}
        fontWeight={700}
        className="fill-zinc-900"
      >
        灯
      </text>

      {/* Caps; a light edge keeps them visible on the dark theme */}
      {[0, 120].map((y) => (
        <rect
          key={y}
          x={38}
          y={y}
          width={44}
          height={9}
          rx={2}
          strokeWidth={1}
          className="fill-zinc-900 stroke-zinc-500/40 dark:fill-zinc-800 dark:stroke-zinc-400/40"
        />
      ))}
    </svg>
  );
};
