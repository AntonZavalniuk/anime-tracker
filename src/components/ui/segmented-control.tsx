"use client";

import type { LucideIcon } from "lucide-react";
import { cn } from "@/lib/utils";

export type SegmentedOption<T extends string> = {
  value: T;
  label: string;
  icon?: LucideIcon;
};

type SegmentedControlProps<T extends string> = {
  options: readonly SegmentedOption<T>[];
  value: T;
  onChange: (value: T) => void;
  "aria-label": string;
  className?: string;
};

/** A row of mutually exclusive options (radio group) styled as buttons. */
export const SegmentedControl = <T extends string>({
  options,
  value,
  onChange,
  className,
  "aria-label": ariaLabel,
}: SegmentedControlProps<T>) => (
  <div role="radiogroup" aria-label={ariaLabel} className={cn("flex gap-2", className)}>
    {options.map(({ value: optionValue, label, icon: Icon }) => {
      const isSelected = optionValue === value;
      return (
        <button
          key={optionValue}
          type="button"
          role="radio"
          aria-checked={isSelected}
          onClick={() => onChange(optionValue)}
          className={cn(
            "flex flex-1 cursor-pointer items-center justify-center gap-1.5 rounded-xl border border-border/60 py-2 text-xs font-medium transition-all",
            isSelected
              ? "border-indigo-500/50 bg-indigo-500/10 text-indigo-600 dark:text-indigo-400 font-semibold"
              : "text-muted-foreground hover:bg-accent hover:text-foreground",
          )}
        >
          {Icon && <Icon className="h-3.5 w-3.5" />}
          {label}
        </button>
      );
    })}
  </div>
);
