import "server-only";

import { cache } from "react";
import { db } from "@/prisma/db";
import { AnimeStatusSchema, parseOrThrow } from "@/validation-schemas/anime";
import { ANIME_PAGE_SIZE, DEFAULT_SORT } from "@/constants/anime";
import { toFilterableAnime } from "@/lib/anime-mappers";
import { countGroups, selectGroupPage } from "@/lib/anime-groups";
import type {
  AnimeBatchResult,
  AnimeCounts,
  GetAnimeBatchParams,
} from "@/types/anime";

const MAX_PAGE_SIZE = 100;
const MAX_QUERY_LENGTH = 200;

/** Every season row of the user; shared by the list and the counters of one request. */
const getUserAnimeRows = cache(async (userId: string) =>
  db.orm.public.Anime.where({ userId }).all(),
);

/**
 * Reads live here (not in "use server" files) so they are not exposed as
 * server actions: actions are dispatched one at a time by the client, which
 * would queue list loading behind mutations.
 *
 * Seasons of one anime (same title) are grouped here, so the list is paged in
 * anime, not in seasons. A personal list is small, so grouping happens in
 * memory instead of in SQL.
 */
export const getAnimeCounts = cache(
  async (userId: string): Promise<AnimeCounts> =>
    countGroups(await getUserAnimeRows(userId)),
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
  const cleanQuery = String(query ?? "")
    .trim()
    .slice(0, MAX_QUERY_LENGTH)
    .toLowerCase();

  const page = selectGroupPage(await getUserAnimeRows(userId), {
    status,
    query: cleanQuery,
    sort,
    offset,
    limit,
  });

  return {
    // `offset` and `nextOffset` count anime (groups); items are their seasons
    items: page.rows.map(toFilterableAnime),
    nextOffset: page.hasMore ? offset + limit : null,
    hasMore: page.hasMore,
  };
};
