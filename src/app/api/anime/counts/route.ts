import { getAnimeCounts } from "@/data/anime";
import { errorResponse, getApiUserId, unauthorized } from "@/lib/api-route";

/** GET /api/anime/counts */
export async function GET() {
  const userId = await getApiUserId();
  if (!userId) return unauthorized();

  try {
    const counts = await getAnimeCounts(userId);
    return Response.json(counts, {
      headers: { "Cache-Control": "private, no-store" },
    });
  } catch (error) {
    return errorResponse(error);
  }
}
