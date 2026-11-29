"use server";

import { cache } from "react";
import { revalidatePath } from "next/cache";
import { createId } from "@paralleldrive/cuid2";
import { Temporal } from "temporal-polyfill";
import { and, or } from "@prisma/orm-postgres/orm-client";

import { verifySession } from "@/lib/dal";
import {
  ExpectedError,
  toActionResult,
  type ActionResult,
} from "@/lib/action-result";
import {
  AnimeIdSchema,
  AnimeInputSchema,
  AnimeStatusSchema,
  DuplicateModeSchema,
  EpisodeSchema,
  ImportAnimeItemSchema,
  ImportAnimeListSchema,
  parseOrThrow,
} from "@/validation-schemas/anime";
import { db } from "../prisma/db";
import type { Models } from "../prisma/contract";

export type AnimeStatus = Models.public_Anime["status"];

const DUPLICATE_ANIME_MESSAGE =
  "This anime (same title and season) is already in your list.";

/** Escapes LIKE wildcards so `%` and `_` in a search query match literally. */
const escapeLikePattern = (value: string) => value.replace(/[\\%_]/g, "\\$&");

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

export type FilterableAnime = {
  id: string;
  title: string;
  originalTitle: string | null;
  season: number;
  episode: number;
  episodes: number;
  status: AnimeStatus;
  posterUrl: string | null;
};

export type AnimeCounts = {
  ALL: number;
  AIRING: number;
  COMPLETED: number;
  UPCOMING: number;
};

export type GetAnimeBatchParams = {
  offset?: number;
  limit?: number;
  status?: AnimeStatus | "ALL";
  query?: string;
};

export type AnimeBatchResult = {
  items: FilterableAnime[];
  nextOffset: number | null;
  hasMore: boolean;
};

export type UpdateAnimeInput = {
  id?: string;
  title: string;
  originalTitle: string | null;
  posterUrl?: string | null;
  season: number;
  episode: number;
  episodes: number;
  status: AnimeStatus;
};

export type ImportAnimeInput = {
  title: string;
  originalTitle?: string | null;
  posterUrl?: string | null;
  season?: number;
  episode?: number;
  episodes?: number;
  status?: AnimeStatus;
};

export const getMyAnimeList = cache(async () => {
  const { userId } = await verifySession();

  const anime = await db.orm.public.Anime.where({ userId })
    .orderBy((m) => m.title.asc())
    .all();

  return anime;
});

export type Anime = Awaited<ReturnType<typeof getMyAnimeList>>[number];

export const getAnimeCounts = cache(async (): Promise<AnimeCounts> => {
  const { userId } = await verifySession();

  const groups = await db.orm.public.Anime.where({ userId })
    .groupBy("status")
    .aggregate((a) => ({ count: a.count() }));

  const counts: AnimeCounts = {
    ALL: 0,
    AIRING: 0,
    COMPLETED: 0,
    UPCOMING: 0,
  };

  for (const group of groups) {
    const status = group.status as AnimeStatus;
    if (status in counts) {
      counts[status] = group.count;
      counts.ALL += group.count;
    }
  }

  return counts;
});

export const getAnimeBatch = async ({
  offset = 0,
  limit = 25,
  status = "ALL",
  query = "",
}: GetAnimeBatchParams = {}): Promise<AnimeBatchResult> => {
  const { userId } = await verifySession();

  offset = Math.max(0, Math.floor(Number(offset) || 0));
  limit = Math.min(100, Math.max(1, Math.floor(Number(limit) || 25)));
  if (status !== "ALL") status = parseOrThrow(AnimeStatusSchema, status);
  const cleanQuery = String(query ?? "").trim().slice(0, 200);

  const baseCollection = db.orm.public.Anime.where((m) => {
    const conditions = [m.userId.eq(userId)];

    if (status && status !== "ALL") {
      conditions.push(m.status.eq(status));
    }

    if (cleanQuery) {
      const q = `%${escapeLikePattern(cleanQuery)}%`;
      conditions.push(or(m.title.ilike(q), m.originalTitle.ilike(q)));
    }

    return and(...conditions);
  });

  const rows = await baseCollection
    .orderBy((m) => m.title.asc())
    .offset(offset)
    .limit(limit + 1)
    .all();

  const hasMore = rows.length > limit;
  const items: FilterableAnime[] = (hasMore ? rows.slice(0, limit) : rows).map(
    (item) => ({
      id: item.id,
      title: item.title,
      originalTitle: item.originalTitle,
      season: item.season,
      episode: item.episode,
      episodes: item.episodes,
      status: item.status,
      posterUrl: item.posterUrl,
    }),
  );

  return {
    items,
    nextOffset: hasMore ? offset + limit : null,
    hasMore,
  };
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

  revalidatePath("/");
  return {
    id: anime.id,
    title: anime.title,
    originalTitle: anime.originalTitle,
    season: anime.season,
    episode: anime.episode,
    episodes: anime.episodes,
    status: anime.status,
    posterUrl: anime.posterUrl,
  };
  });

export const updateAnime = async (
  id: string,
  data: UpdateAnimeInput,
): Promise<ActionResult<FilterableAnime>> =>
  toActionResult(async () => {
    const { userId } = await verifySession();

    id = parseOrThrow(AnimeIdSchema, id);
    data = parseOrThrow(AnimeInputSchema, data);

    const duplicateId = await findDuplicateId(userId, data.title, data.season);
    if (duplicateId && duplicateId !== id) {
      throw new ExpectedError(DUPLICATE_ANIME_MESSAGE);
    }

    const anime = await db.orm.public.Anime.where({ id, userId }).update({
      title: data.title,
      originalTitle: data.originalTitle,
      posterUrl: data.posterUrl,
      season: data.season,
      episode: data.episode,
      episodes: data.episodes,
      status: data.status,
      updatedAt: Temporal.Now.plainDateTimeISO(),
  });

  if (!anime) {
    throw new ExpectedError("Anime not found or unauthorized");
  }

  revalidatePath("/");
  return {
    id: anime.id,
    title: anime.title,
    originalTitle: anime.originalTitle,
    season: anime.season,
    episode: anime.episode,
    episodes: anime.episodes,
    status: anime.status,
    posterUrl: anime.posterUrl,
  };
  });

export const deleteAnime = async (id: string) =>
  toActionResult(async () => {
    const { userId } = await verifySession();

    id = parseOrThrow(AnimeIdSchema, id);

    const anime = await db.orm.public.Anime.where({ id, userId }).delete();

    if (!anime) {
      throw new ExpectedError("Anime not found or unauthorized");
    }

    revalidatePath("/");
    return {
      id: anime.id,
      title: anime.title,
      status: anime.status,
      success: true,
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
    throw new ExpectedError("Anime not found or unauthorized");
  }

  revalidatePath("/");
  return { id: updated.id, episode: updated.episode, title: updated.title };
  });

export const exportAnimeList = async (): Promise<ImportAnimeInput[]> => {
  const { userId } = await verifySession();

  const rows = await db.orm.public.Anime.where({ userId })
    .orderBy((m) => m.title.asc())
    .all();

  return rows.map((item) => ({
    title: item.title,
    originalTitle: item.originalTitle,
    posterUrl: item.posterUrl,
    season: item.season,
    episode: item.episode,
    episodes: item.episodes,
    status: item.status,
  }));
};

export const importAnimeList = async (
  items: ImportAnimeInput[],
  duplicateMode: "skip" | "overwrite" = "skip",
) =>
  toActionResult(async () => {
    const { userId } = await verifySession();

    const rows = parseOrThrow(ImportAnimeListSchema, items);
    const mode = parseOrThrow(DuplicateModeSchema, duplicateMode);

    let createdCount = 0;
    let updatedCount = 0;
    let skippedCount = 0;

    for (const row of rows) {
      const parsed = ImportAnimeItemSchema.safeParse(row);
      if (!parsed.success) {
        skippedCount++;
        continue;
      }
      const payload = parsed.data;

      // Duplicates are looked up only inside the current user's list
      const existingId = await findDuplicateId(
        userId,
        payload.title,
        payload.season,
      );

      if (existingId) {
        if (mode === "overwrite") {
          await db.orm.public.Anime.where({ id: existingId, userId }).update({
            ...payload,
            updatedAt: Temporal.Now.plainDateTimeISO(),
          });
          updatedCount++;
        } else {
          skippedCount++;
        }
      } else {
        await db.orm.public.Anime.create({
          ...payload,
          id: createId(),
          userId,
          updatedAt: Temporal.Now.plainDateTimeISO(),
        });
        createdCount++;
      }
    }

    revalidatePath("/");
    return { createdCount, updatedCount, skippedCount, total: rows.length };
  });
