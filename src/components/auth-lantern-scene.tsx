"use client";

import {
  useRef,
  useState,
  type FocusEvent,
  type PointerEvent,
  type ReactNode,
} from "react";
import { PaperLantern } from "@/components/paper-lantern";
import { cn } from "@/lib/utils";

/** How far the tassel can be pulled, and how far counts as "pulled" (px). */
const PULL_MAX = 70;
const PULL_TRIGGER = 35;
/** Movement below this is a tap, not a pull. */
const TAP_SLOP = 6;

const Tassel = () => (
  <svg viewBox="0 0 24 46" aria-hidden="true" className="h-11 w-6">
    <rect x={9} y={2} width={6} height={5} rx={1.5} className="fill-amber-500" />
    <circle cx={12} cy={10} r={3.5} className="fill-amber-400" />
    <path
      d="M12 12 L7 42 M12 12 L10 44 M12 12 L12 45 M12 12 L14 44 M12 12 L17 42"
      fill="none"
      strokeWidth={2}
      strokeLinecap="round"
      className="stroke-red-600 dark:stroke-red-500"
    />
  </svg>
);

/**
 * Wraps the auth card in a dim room with a paper lantern. Pull the tassel
 * (or click it, or press Enter/Space) to light it; focusing a field lights it
 * too. The form is always usable, light only changes how it looks.
 */
export const AuthLanternScene = ({ children }: { children: ReactNode }) => {
  const [lit, setLit] = useState(false);
  const swayRef = useRef<HTMLDivElement>(null);
  const pullRef = useRef<HTMLDivElement>(null);
  const drag = useRef<{ startY: number; dy: number } | null>(null);
  // A pull that was already handled must not also count as a click
  const ignoreClick = useRef(false);
  // Once the user has chosen, focusing a field no longer lights it
  const userChose = useRef(false);

  // Runs on the compositor and replays on every call, without re-mounting
  // anything (a new key would drop keyboard focus from the tassel button).
  const sway = () => {
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    swayRef.current?.animate(
      [
        { transform: "rotate(0deg)" },
        { transform: "rotate(7deg)", offset: 0.2 },
        { transform: "rotate(-5deg)", offset: 0.45 },
        { transform: "rotate(3deg)", offset: 0.65 },
        { transform: "rotate(-1.5deg)", offset: 0.85 },
        { transform: "rotate(0deg)" },
      ],
      { duration: 1600, easing: "ease-in-out" },
    );
  };

  const toggle = () => {
    userChose.current = true;
    setLit((value) => !value);
    sway();
  };

  const handleFocusCapture = (event: FocusEvent<HTMLDivElement>) => {
    if (userChose.current || !(event.target instanceof HTMLInputElement)) {
      return;
    }
    userChose.current = true;
    setLit(true);
    sway();
  };

  // The tassel follows the pointer through a ref, so dragging doesn't
  // re-render React on every move.
  const handlePointerDown = (event: PointerEvent<HTMLButtonElement>) => {
    event.currentTarget.setPointerCapture(event.pointerId);
    drag.current = { startY: event.clientY, dy: 0 };
    ignoreClick.current = false;
    if (pullRef.current) pullRef.current.style.transition = "none";
  };

  const handlePointerMove = (event: PointerEvent<HTMLButtonElement>) => {
    if (!drag.current || !pullRef.current) return;
    const dy = Math.min(
      PULL_MAX,
      Math.max(0, event.clientY - drag.current.startY),
    );
    drag.current.dy = dy;
    pullRef.current.style.transform = `translateY(${dy}px)`;
  };

  const endPull = (cancelled: boolean) => {
    const current = drag.current;
    if (!current) return;
    drag.current = null;
    // Clearing the inline styles lets the CSS spring pull it back
    if (pullRef.current) {
      pullRef.current.style.transition = "";
      pullRef.current.style.transform = "";
    }
    if (cancelled) return;
    if (current.dy >= PULL_TRIGGER) {
      ignoreClick.current = true;
      toggle();
    } else if (current.dy >= TAP_SLOP) {
      ignoreClick.current = true;
    }
  };

  const handleClick = () => {
    if (ignoreClick.current) {
      ignoreClick.current = false;
      return;
    }
    toggle();
  };

  return (
    <div
      onFocusCapture={handleFocusCapture}
      className="relative flex min-h-screen items-center justify-center overflow-hidden bg-transparent px-4 py-12"
    >
      {/* The room is dim until the lantern is lit */}
      <div
        aria-hidden="true"
        className={cn(
          "pointer-events-none fixed inset-0 -z-40 bg-slate-900/20 transition-opacity duration-700 motion-reduce:transition-none dark:bg-black/45",
          lit ? "opacity-0" : "opacity-100",
        )}
      />

      {/* Lantern, its light and the tassel */}
      <div className="absolute top-0 right-6 z-20 flex w-[4.5rem] flex-col items-center sm:w-24 lg:right-auto lg:left-[calc(50%-23rem)] lg:w-28 lg:-translate-x-1/2">
        {/* Warm light spilling over the card and a halo around the lantern */}
        <div
          aria-hidden="true"
          className={cn(
            "pointer-events-none absolute top-24 left-1/2 -z-10 h-160 w-160 -translate-x-1/2 -translate-y-1/2 rounded-full bg-[radial-gradient(circle,rgba(255,176,64,0.38)_0%,rgba(255,120,40,0.14)_42%,transparent_70%)] transition-opacity duration-700 motion-reduce:transition-none",
            lit ? "animate-lantern-lit opacity-100" : "opacity-0",
          )}
        />
        <div
          aria-hidden="true"
          className={cn(
            "pointer-events-none absolute top-24 left-1/2 -z-10 h-32 w-32 -translate-x-1/2 -translate-y-1/2 rounded-full bg-amber-400/40 blur-2xl transition-opacity duration-700 motion-reduce:transition-none dark:bg-amber-300/30",
            lit ? "animate-lantern-lit opacity-100" : "opacity-0",
          )}
        />

        <div
          ref={swayRef}
          className="flex w-full origin-top flex-col items-center"
        >
          <div
            aria-hidden="true"
            className="h-10 w-0.5 bg-zinc-700 dark:bg-zinc-400"
          />
          <PaperLantern lit={lit} className="relative z-10 w-full" />

          {/* The cord runs up behind the lantern, so pulling it down never
              shows a gap at the top */}
          <div className="relative h-0 w-full">
            <div
              ref={pullRef}
              className="absolute inset-x-0 top-0 mx-auto flex w-12 flex-col items-center transition-transform duration-500 ease-[cubic-bezier(.34,1.8,.64,1)] motion-reduce:transition-none"
            >
              <div
                aria-hidden="true"
                className="-mt-24 h-32 w-0.5 bg-zinc-700 dark:bg-zinc-400"
              />
              <button
                type="button"
                aria-label={lit ? "Put out the lantern" : "Light the lantern"}
                aria-pressed={lit}
                onClick={handleClick}
                onPointerDown={handlePointerDown}
                onPointerMove={handlePointerMove}
                onPointerUp={() => endPull(false)}
                onPointerCancel={() => endPull(true)}
                className="flex h-14 w-12 cursor-grab touch-none items-start justify-center rounded-lg pt-1 outline-none select-none focus-visible:ring-2 focus-visible:ring-amber-500 active:cursor-grabbing"
              >
                <Tassel />
              </button>
            </div>
          </div>
        </div>
      </div>

      <div className="relative z-10 w-full max-w-md">
        {children}
      </div>
    </div>
  );
};
