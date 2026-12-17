import { useId } from "react";
import { PETAL_PATH } from "@/components/sakura-loader";
import { cn } from "@/lib/utils";

type Palette = { sky: [string, string]; far: string; near: string };

// Each title gets one of these, so a list of anime without posters is not a
// wall of the same grey box, while all seasons of one anime match.
const PALETTES: Palette[] = [
  { sky: ["#f9a8d4", "#a78bfa"], far: "#8b5cf6", near: "#5b21b6" }, // sakura
  { sky: ["#fdba74", "#f472b6"], far: "#db2777", near: "#831843" }, // dusk
  { sky: ["#7dd3fc", "#a5b4fc"], far: "#6366f1", near: "#3730a3" }, // sky
  { sky: ["#6ee7b7", "#7dd3fc"], far: "#14b8a6", near: "#115e59" }, // mint
];

const PETALS = [
  { x: 10, y: 14, r: 20, s: 0.17 },
  { x: 22, y: 30, r: -35, s: 0.12 },
  { x: 48, y: 8, r: 50, s: 0.13 },
  { x: 52, y: 40, r: -20, s: 0.16 },
  { x: 34, y: 48, r: 80, s: 0.11 },
] as const;

const hash = (text: string) => {
  let h = 0;
  for (let i = 0; i < text.length; i++) h = (h * 31 + text.charCodeAt(i)) | 0;
  return Math.abs(h);
};

type PosterPlaceholderProps = {
  /** Picks the colors; the same title always looks the same */
  title: string;
  className?: string;
};

/**
 * Stand-in for a missing poster: a sakura-night scene (moon, mountains,
 * petals). Static on purpose: a list can show dozens of these at once.
 */
export const PosterPlaceholder = ({
  title,
  className,
}: PosterPlaceholderProps) => {
  const id = useId();
  const palette = PALETTES[hash(title.trim().toLowerCase()) % PALETTES.length];

  return (
    <svg
      aria-hidden
      viewBox="0 0 60 80"
      preserveAspectRatio="xMidYMid slice"
      className={cn("block", className)}
    >
      <defs>
        <linearGradient id={`${id}-sky`} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor={palette.sky[0]} />
          <stop offset="1" stopColor={palette.sky[1]} />
        </linearGradient>
      </defs>
      <rect width="60" height="80" fill={`url(#${id}-sky)`} />

      {/* Moon with a soft halo */}
      <circle cx="40" cy="24" r="15" fill="#fff" opacity="0.2" />
      <circle cx="40" cy="24" r="9" fill="#fff" opacity="0.85" />

      {/* Falling petals */}
      {PETALS.map((p, i) => (
        <path
          key={i}
          d={PETAL_PATH}
          fill="#fff"
          opacity="0.75"
          transform={`translate(${p.x} ${p.y}) rotate(${p.r}) scale(${p.s}) translate(-50 -50)`}
        />
      ))}

      {/* Two layers of mountains */}
      <path
        d="M0 58 L14 42 L26 54 L38 36 L60 56 L60 80 L0 80 Z"
        fill={palette.far}
        opacity="0.75"
      />
      <path
        d="M0 68 L18 54 L32 66 L46 52 L60 64 L60 80 L0 80 Z"
        fill={palette.near}
        opacity="0.9"
      />
    </svg>
  );
};
