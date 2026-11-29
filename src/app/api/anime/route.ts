import type { NextRequest } from "next/server";

import { getAnimeBatch } from "@/data/anime";
import type { AnimeStatus } from "@/types/anime";
import { errorResponse, getApiUserId, unauthorized } from "@/lib/api-route";

/** GET /api/anime?offset=0&limit=25&status=AIRING&q=naruto&sort=updated */
export async function GET(request: NextRequest) {
  const userId = await getApiUserId();
  if (!userId) return unauthorized();

  const params = request.nextUrl.searchParams;

  try {
    const batch = await getAnimeBatch(userId, {
      offset: Number(params.get("offset") ?? 0),
      limit: Number(params.get("limit") ?? undefined),
      status: (params.get("status") ?? "ALL") as AnimeStatus | "ALL",
      query: params.get("q") ?? "",
      sort: params.get("sort") === "updated" ? "updated" : "title",
    });
    return Response.json(batch, {
      headers: { "Cache-Control": "private, no-store" },
    });
  } catch (error) {
    return errorResponse(error);
  }
}
