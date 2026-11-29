import "server-only";

import { cache } from "react";
import { and, or } from "@prisma/orm-postgres/orm-client";

import { db } from "@/prisma/db";
import { AnimeStatusSchema, parseOrThrow } from "@/validation-schemas/anime";
import { ANIME_PAGE_SIZE, DEFAULT_SORT } from "@/constants/anime";
import { toFilterableAnime } from "@/lib/anime-mappers";
import type {
  AnimeBatchResult,
  AnimeCounts,
  AnimeStatus,
  GetAnimeBatchParams,
} from "@/types/anime";

const MAX_PAGE_SIZE = 100;
const MAX_QUERY_LENGTH = 200;

/** Escapes LIKE wildcards so `%` and `_` in a search query match literally. */
const escapeLikePattern = (value: string) => value.replace(/[\\%_]/g, "\\$&");

/**
 * Reads live here (not in "use server" files) so they are not exposed as
 * server actions: actions are dispatched one at a time by the client, which
 * would queue list loading behind mutations.
 */
export const getAnimeCounts = cache(
  async (userId: string): Promise<AnimeCounts> => {
    const groups = await db.orm.public.Anime.where({ userId })
      .groupBy("status")
      .aggregate((a) => ({ count: a.count() }));

    const counts: AnimeCounts = { ALL: 0, AIRING: 0, COMPLETED: 0, UPCOMING: 0 };

    for (const group of groups) {
      const status = group.status as AnimeStatus;
      if (status in counts) {
        counts[status] = group.count;
        counts.ALL += group.count;
      }
    }

    return counts;
  },
);

export const getAnimeBatch = async (
  userId: string,
  {
    offset = 0,
    limit = ANIME_PAGE_SIZE,
    status = "ALL",
    query = "",
    sort = DEFAULT_SORT,
  }: GetAnimeBatchParams = {},
): Promise<AnimeBatchResult> => {
  offset = Math.max(0, Math.floor(Number(offset) || 0));
  limit = Math.min(
    MAX_PAGE_SIZE,
    Math.max(1, Math.floor(Number(limit) || ANIME_PAGE_SIZE)),
  );
  if (status !== "ALL") status = parseOrThrow(AnimeStatusSchema, status);
  const cleanQuery = String(query ?? "").trim().slice(0, MAX_QUERY_LENGTH);

  const rows = await db.orm.public.Anime.where((m) => {
    const conditions = [m.userId.eq(userId)];

    if (status !== "ALL") {
      conditions.push(m.status.eq(status));
    }

    if (cleanQuery) {
      const q = `%${escapeLikePattern(cleanQuery)}%`;
      conditions.push(or(m.title.ilike(q), m.originalTitle.ilike(q)));
    }

    return and(...conditions);
  })
    .orderBy(
      sort === "updated"
        ? // id keeps the order stable between pages when timestamps tie
          [(m) => m.updatedAt.desc(), (m) => m.id.asc()]
        : [(m) => m.title.asc(), (m) => m.id.asc()],
    )
    .offset(offset)
    .limit(limit + 1)
    .all();

  const hasMore = rows.length > limit;
  const items = (hasMore ? rows.slice(0, limit) : rows).map(toFilterableAnime);

  return {
    items,
    nextOffset: hasMore ? offset + limit : null,
    hasMore,
  };
};
