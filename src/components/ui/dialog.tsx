"use client";

import type { ReactNode } from "react";
import { Dialog } from "@base-ui/react/dialog";
import { X, type LucideIcon } from "lucide-react";
import { cn } from "@/lib/utils";

const SIZE_CLASSES = {
  sm: "max-w-sm",
  md: "max-w-md",
  lg: "max-w-lg",
} as const;

type DialogFrameProps = {
  open: boolean;
  onClose: () => void;
  size?: keyof typeof SIZE_CLASSES;
  className?: string;
  children: ReactNode;
};

/** Modal with the app's backdrop and card styling; content is up to the caller. */
export const DialogFrame = ({
  open,
  onClose,
  size = "md",
  className,
  children,
}: DialogFrameProps) => (
  <Dialog.Root open={open} onOpenChange={(isOpen) => !isOpen && onClose()}>
    <Dialog.Portal>
      <Dialog.Backdrop className="fixed inset-0 z-50 bg-black/60 backdrop-blur-sm transition-opacity animate-in fade-in duration-200" />
      <Dialog.Popup
        className={cn(
          "fixed left-1/2 top-1/2 z-50 w-full -translate-x-1/2 -translate-y-1/2 rounded-2xl border border-border/60 bg-card/95 p-6 shadow-2xl backdrop-blur-xl transition-all duration-200 animate-in fade-in zoom-in-95",
          SIZE_CLASSES[size],
          className,
        )}
      >
        {children}
      </Dialog.Popup>
    </Dialog.Portal>
  </Dialog.Root>
);

type AppDialogProps = DialogFrameProps & {
  title: ReactNode;
  icon: LucideIcon;
  titleClassName?: string;
};

/** Standard dialog: icon + title header with a close button, then the content. */
export const AppDialog = ({
  title,
  icon: Icon,
  titleClassName,
  children,
  ...frameProps
}: AppDialogProps) => (
  <DialogFrame {...frameProps}>
    <div className="flex items-center justify-between pb-4 border-b border-border/50">
      <div className="flex items-center gap-2">
        <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-indigo-500/10 text-indigo-500">
          <Icon className="h-4 w-4" />
        </div>
        <Dialog.Title
          className={cn("text-base font-bold tracking-tight", titleClassName)}
        >
          {title}
        </Dialog.Title>
      </div>
      <Dialog.Close
        aria-label="Close"
        className="flex h-8 w-8 items-center justify-center rounded-lg text-muted-foreground transition-colors hover:bg-accent hover:text-foreground"
      >
        <X className="h-4 w-4" />
      </Dialog.Close>
    </div>
    {children}
  </DialogFrame>
);

export { Dialog };
