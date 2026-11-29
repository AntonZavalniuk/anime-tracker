"use server";

import { createId } from "@paralleldrive/cuid2";
import { Temporal } from "temporal-polyfill";
import type { z } from "zod";

import { verifySession } from "@/lib/dal";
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
  FilterableAnime,
  ImportAnimeInput,
  UpdateAnimeInput,
} from "@/types/anime";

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

export const addNewAnime = async (
  data: UpdateAnimeInput,
): Promise<ActionResult<FilterableAnime>> =>
  toActionResult(async () => {
    const { userId } = await verifySession();

    const { id: customId, ...fields } = parseOrThrow(AnimeInputSchema, data);

    if (await findDuplicateId(userId, fields.title, fields.season)) {
      throw new ExpectedError(DUPLICATE_ANIME_MESSAGE);
    }

    const anime = await db.orm.public.Anime.create({
      ...fields,
      id: customId || createId(),
      userId,
      updatedAt: Temporal.Now.plainDateTimeISO(),
    });

    return toFilterableAnime(anime);
  });

export const updateAnime = async (
  id: string,
  data: UpdateAnimeInput,
): Promise<ActionResult<FilterableAnime>> =>
  toActionResult(async () => {
    const { userId } = await verifySession();

    id = parseOrThrow(AnimeIdSchema, id);
    const fields = parseOrThrow(AnimeFieldsSchema, data);

    const duplicateId = await findDuplicateId(
      userId,
      fields.title,
      fields.season,
    );
    if (duplicateId && duplicateId !== id) {
      throw new ExpectedError(DUPLICATE_ANIME_MESSAGE);
    }

    const anime = await db.orm.public.Anime.where({ id, userId }).update({
      ...fields,
      updatedAt: Temporal.Now.plainDateTimeISO(),
    });

    if (!anime) {
      throw new ExpectedError(NOT_FOUND_MESSAGE);
    }

    return toFilterableAnime(anime);
  });

export const deleteAnime = async (id: string) =>
  toActionResult(async () => {
    const { userId } = await verifySession();

    id = parseOrThrow(AnimeIdSchema, id);

    const anime = await db.orm.public.Anime.where({ id, userId }).delete();

    if (!anime) {
      throw new ExpectedError(NOT_FOUND_MESSAGE);
    }

    return { id: anime.id, title: anime.title, status: anime.status };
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

    return {
      createdCount,
      updatedCount: toUpdate.size,
      skippedCount,
      total: rows.length,
    };
  });
