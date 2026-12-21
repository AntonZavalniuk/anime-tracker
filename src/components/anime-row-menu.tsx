"use client";

import { Menu } from "@base-ui/react/menu";
import { MoreHorizontal, Pencil, Trash2 } from "lucide-react";
import { cn } from "@/lib/utils";

const ITEM_CLASS =
  "flex cursor-pointer items-center gap-2.5 rounded-lg px-2.5 py-2.5 text-sm font-medium outline-none data-highlighted:bg-accent";

type AnimeRowMenuProps = {
  title: string;
  onEdit: () => void;
  onDelete: () => void;
  className?: string;
};

/** Edit / Delete behind one button, for rows too narrow for two icons. */
export const AnimeRowMenu = ({
  title,
  onEdit,
  onDelete,
  className,
}: AnimeRowMenuProps) => (
  <Menu.Root>
    <Menu.Trigger
      aria-label={`Actions for ${title}`}
      className={cn(
        "flex h-8 w-8 shrink-0 cursor-pointer items-center justify-center rounded-lg text-muted-foreground transition-all hover:bg-accent hover:text-foreground active:scale-95 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500/50",
        className,
      )}
    >
      <MoreHorizontal className="h-5 w-5" />
    </Menu.Trigger>
    <Menu.Portal>
      <Menu.Positioner sideOffset={6} align="end" className="z-50">
        <Menu.Popup className="min-w-40 rounded-xl border border-border/60 bg-card/95 p-1.5 shadow-2xl backdrop-blur-xl outline-none">
          <Menu.Item className={ITEM_CLASS} onClick={onEdit}>
            <Pencil className="h-4 w-4 text-muted-foreground" />
            Edit
          </Menu.Item>
          <Menu.Item
            className={cn(
              ITEM_CLASS,
              "text-destructive data-highlighted:bg-destructive/10",
            )}
            onClick={onDelete}
          >
            <Trash2 className="h-4 w-4" />
            Delete
          </Menu.Item>
        </Menu.Popup>
      </Menu.Positioner>
    </Menu.Portal>
  </Menu.Root>
);
