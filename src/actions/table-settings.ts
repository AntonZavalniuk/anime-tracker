"use server";

import { createId } from "@paralleldrive/cuid2";
import { updateTag } from "next/cache";
import { Temporal } from "temporal-polyfill";

import { verifySession } from "@/lib/dal";
import { toActionResult, type ActionResult } from "@/lib/action-result";
import { DEFAULT_TABLE_SETTINGS } from "@/constants/anime";
import {
  TableSettingsInputSchema,
  parseOrThrow,
} from "@/validation-schemas/anime";
import { db } from "@/prisma/db";
import { tableSettingsTag } from "@/lib/cache-tags";
import type { UpdateTableSettingsInput } from "@/types/anime";

export const updateTableSettings = async (
  data: UpdateTableSettingsInput,
): Promise<ActionResult<void>> =>
  toActionResult(async () => {
    const { userId } = await verifySession();

    data = parseOrThrow(TableSettingsInputSchema, data);
    const updatedAt = Temporal.Now.plainDateTimeISO();

    // Single round trip in the common case: the row is created at registration
    const updatedRows = await db.orm.public.TableSettings.where({
      userId,
    }).updateAndCount({ ...data, updatedAt });

    if (updatedRows === 0) {
      await db.orm.public.TableSettings.create({
        ...DEFAULT_TABLE_SETTINGS,
        ...data,
        id: createId(),
        userId,
        updatedAt,
      });
    }

    updateTag(tableSettingsTag(userId));
  });
