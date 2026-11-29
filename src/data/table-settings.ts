import "server-only";

import { cache } from "react";
import { createId } from "@paralleldrive/cuid2";
import { Temporal } from "temporal-polyfill";

import { db } from "@/prisma/db";
import { DEFAULT_TABLE_SETTINGS } from "@/constants/anime";
import { toTableSettings } from "@/lib/anime-mappers";
import type { TableSettings } from "@/types/anime";

export const getTableSettings = cache(
  async (userId: string): Promise<TableSettings> => {
    const settings = await db.orm.public.TableSettings.where({
      userId,
    }).first();
    if (settings) return toTableSettings(settings);

    // Fallback for accounts created before settings rows existed
    const created = await db.orm.public.TableSettings.create({
      ...DEFAULT_TABLE_SETTINGS,
      id: createId(),
      userId,
      updatedAt: Temporal.Now.plainDateTimeISO(),
    });
    return toTableSettings(created);
  },
);
