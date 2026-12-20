import type { NextRequest } from "next/server";

import { getAnimeBatch } from "@/data/anime";
import { parseListUrlState } from "@/lib/list-url-state";
import { errorResponse, getApiUserId, unauthorized } from "@/lib/api-route";

/** GET /api/anime?offset=0&limit=25&status=AIRING&q=naruto&sort=updated */
export async function GET(request: NextRequest) {
  const userId = await getApiUserId();
  if (!userId) return unauthorized();

  const params = request.nextUrl.searchParams;

  const listState = parseListUrlState(params);

  try {
    const batch = await getAnimeBatch(userId, {
      offset: Number(params.get("offset") ?? 0),
      limit: Number(params.get("limit") ?? undefined),
      // Unknown values fall back to the defaults instead of reaching the query
      status: params.has("status") ? listState.status : "ALL",
      query: listState.query,
      sort: listState.sort,
    });
    return Response.json(batch, {
      headers: { "Cache-Control": "private, no-store" },
    });
  } catch (error) {
    return errorResponse(error);
  }
}
