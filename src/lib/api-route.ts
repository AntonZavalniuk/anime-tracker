import "server-only";

import { getSession } from "@/lib/session";
import { ExpectedError } from "@/lib/action-result";

/** Session user id for API routes (the proxy does not guard /api). */
export const getApiUserId = async (): Promise<string | null> => {
  const session = await getSession();
  return session?.userId ?? null;
};

export const unauthorized = () =>
  Response.json({ error: "Unauthorized" }, { status: 401 });

/** Maps an error to a JSON response; only expected errors expose their message. */
export const errorResponse = (error: unknown) => {
  if (error instanceof ExpectedError) {
    return Response.json({ error: error.message }, { status: 400 });
  }
  console.error(error);
  return Response.json({ error: "Internal server error" }, { status: 500 });
};
