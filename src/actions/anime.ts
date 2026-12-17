"use server";

import { createId } from "@paralleldrive/cuid2";
import { updateTag } from "next/cache";
import { Temporal } from "temporal-polyfill";
import type { z } from "zod";

import { verifySession } from "@/lib/dal";
import { getAnimeCounts } from "@/data/anime";
import { animeTag } from "@/lib/cache-tags";
import {
  ExpectedError,
  toActionResult,
  type ActionResult,
} from "@/lib/action-result";
import { toExportedAnime, toFilterableAnime } from "@/lib/anime-mappers";
import {
  AnimeFieldsSchema,
  AnimeIdSchema,
  AnimeInputSchema,
  DuplicateModeSchema,
  EpisodeSchema,
  ImportAnimeItemSchema,
  ImportAnimeListSchema,
  parseOrThrow,
} from "@/validation-schemas/anime";
import { db } from "@/prisma/db";
import type {
  AnimeCounts,
  FilterableAnime,
  ImportAnimeInput,
  UpdateAnimeInput,
} from "@/types/anime";

/** What add/update/delete return: the result plus fresh tab counters. */
export type WithCounts<T> = T & { counts: AnimeCounts };

const DUPLICATE_ANIME_MESSAGE =
  "This anime (same title and season) is already in your list.";
const NOT_FOUND_MESSAGE = "Anime not found or unauthorized";

/** Returns the id of the user's anime with the same title and season, if any. */
const findDuplicateId = async (
  userId: string,
  title: string,
  season: number,
): Promise<string | null> => {
  const existing = await db.orm.public.Anime.where({
    userId,
    title,
    season,
  }).first();
  return existing?.id ?? null;
};

/** Postgres unique violation (SQLSTATE 23505), also when wrapped in a `cause`. */
const isUniqueViolation = (error: unknown): boolean => {
  let current: unknown = error;
  for (let depth = 0; current && depth < 5; depth++) {
    const { sqlState, code, cause } = current as {
      sqlState?: string;
      code?: string;
      cause?: unknown;
    };
    if (sqlState === "23505" || code === "23505") return true;
    current = cause;
  }
  return false;
};

/**
 * A failed write is most likely the unique index on (user, title, season), so
 * duplicates are detected from the error instead of a read before every write.
 * If the error doesn't say so, the old lookup decides; anything else is rethrown.
 */
const throwDuplicateOrRethrow = async (
  error: unknown,
  userId: string,
  title: string,
  season: number,
  ownId?: string,
): Promise<never> => {
  if (isUniqueViolation(error)) {
    throw new ExpectedError(DUPLICATE_ANIME_MESSAGE);
  }
  const duplicateId = await findDuplicateId(userId, title, season);
  if (duplicateId && duplicateId !== ownId) {
    throw new ExpectedError(DUPLICATE_ANIME_MESSAGE);
  }
  throw error;
};

/** Expires the user's cached list and returns the up-to-date counters. */
const refreshAnimeData = async (userId: string): Promise<AnimeCounts> => {
  updateTag(animeTag(userId));
  return getAnimeCounts(userId);
};

export const addNewAnime = async (
  data: UpdateAnimeInput,
): Promise<ActionResult<WithCounts<{ anime: FilterableAnime }>>> =>
  toActionResult(async () => {
    const { userId } = await verifySession();

    const { id: customId, ...fields } = parseOrThrow(AnimeInputSchema, data);

    const anime = await db.orm.public.Anime.create({
      ...fields,
      id: customId || createId(),
      userId,
      updatedAt: Temporal.Now.plainDateTimeISO(),
    }).catch((error: unknown) =>
      throwDuplicateOrRethrow(error, userId, fields.title, fields.season),
    );

    return {
      anime: toFilterableAnime(anime),
      counts: await refreshAnimeData(userId),
    };
  });

export const updateAnime = async (
  id: string,
  data: UpdateAnimeInput,
): Promise<ActionResult<WithCounts<{ anime: FilterableAnime }>>> =>
  toActionResult(async () => {
    const { userId } = await verifySession();

    id = parseOrThrow(AnimeIdSchema, id);
    const fields = parseOrThrow(AnimeFieldsSchema, data);

    const anime = await db.orm.public.Anime.where({ id, userId })
      .update({
        ...fields,
        updatedAt: Temporal.Now.plainDateTimeISO(),
      })
      .catch((error: unknown) =>
        throwDuplicateOrRethrow(error, userId, fields.title, fields.season, id),
      );

    if (!anime) {
      throw new ExpectedError(NOT_FOUND_MESSAGE);
    }

    return {
      anime: toFilterableAnime(anime),
      counts: await refreshAnimeData(userId),
    };
  });

export const deleteAnime = async (id: string) =>
  toActionResult(async () => {
    const { userId } = await verifySession();

    id = parseOrThrow(AnimeIdSchema, id);

    const anime = await db.orm.public.Anime.where({ id, userId }).delete();

    if (!anime) {
      throw new ExpectedError(NOT_FOUND_MESSAGE);
    }

    return {
      id: anime.id,
      title: anime.title,
      status: anime.status,
      counts: await refreshAnimeData(userId),
    };
  });

export const updateAnimeEpisode = async (id: string, newEpisode: number) =>
  toActionResult(async () => {
    const { userId } = await verifySession();

    id = parseOrThrow(AnimeIdSchema, id);
    const episode = parseOrThrow(EpisodeSchema, newEpisode);

    const updated = await db.orm.public.Anime.where({ id, userId }).update({
      episode,
      updatedAt: Temporal.Now.plainDateTimeISO(),
    });

    if (!updated) {
      throw new ExpectedError(NOT_FOUND_MESSAGE);
    }

    updateTag(animeTag(userId));

    return { id: updated.id, episode: updated.episode, title: updated.title };
  });

export const exportAnimeList = async (): Promise<ImportAnimeInput[]> => {
  const { userId } = await verifySession();

  const rows = await db.orm.public.Anime.where({ userId })
    .orderBy((m) => m.title.asc())
    .all();

  return rows.map(toExportedAnime);
};

export const importAnimeList = async (
  items: ImportAnimeInput[],
  duplicateMode: "skip" | "overwrite" = "skip",
) =>
  toActionResult(async () => {
    const { userId } = await verifySession();

    const rows = parseOrThrow(ImportAnimeListSchema, items);
    const mode = parseOrThrow(DuplicateModeSchema, duplicateMode);

    // Duplicates are matched by (title, season) inside the current user's list
    const keyOf = (title: string, season: number) => `${season}\u0000${title}`;

    // One query for the user's existing titles instead of one per imported row
    const existing = await db.orm.public.Anime.where({ userId }).all();
    const existingIdByKey = new Map(
      existing.map((anime) => [keyOf(anime.title, anime.season), anime.id]),
    );

    type ImportPayload = z.output<typeof ImportAnimeItemSchema>;
    const toCreate = new Map<string, ImportPayload>();
    const toUpdate = new Map<string, ImportPayload>(); // keyed by anime id
    let skippedCount = 0;

    for (const row of rows) {
      const parsed = ImportAnimeItemSchema.safeParse(row);
      if (!parsed.success) {
        skippedCount++;
        continue;
      }
      const payload = parsed.data;
      const key = keyOf(payload.title, payload.season);
      const existingId = existingIdByKey.get(key);

      if (existingId || toCreate.has(key)) {
        // Already in the list (or earlier in this file): later rows win on overwrite
        if (mode === "overwrite") {
          if (existingId) toUpdate.set(existingId, payload);
          else toCreate.set(key, payload);
        }
        skippedCount += mode === "skip" ? 1 : 0;
        continue;
      }

      toCreate.set(key, payload);
    }

    const now = Temporal.Now.plainDateTimeISO();

    const createdCount = await db.transaction(async (tx) => {
      for (const [id, payload] of toUpdate) {
        await tx.orm.public.Anime.where({ id, userId }).update({
          ...payload,
          updatedAt: now,
        });
      }

      if (toCreate.size === 0) return 0;

      return tx.orm.public.Anime.createAndCount(
        [...toCreate.values()].map((payload) => ({
          ...payload,
          id: createId(),
          userId,
          updatedAt: now,
        })),
      );
    });

    updateTag(animeTag(userId));

    return {
      createdCount,
      updatedCount: toUpdate.size,
      skippedCount,
      total: rows.length,
    };
  });
