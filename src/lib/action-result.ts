/**
 * Server actions must not throw for expected failures (validation, duplicates,
 * not found): in production Next.js hides thrown error messages from the
 * client. Expected failures are returned as values instead.
 */
export type ActionResult<T> =
  | { ok: true; data: T }
  | { ok: false; error: string };

/** An error whose message is safe and meant to be shown to the user. */
export class ExpectedError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "ExpectedError";
  }
}

/**
 * Runs a server action body and converts an `ExpectedError` into a failed
 * result. Anything else (including Next.js redirects) is rethrown.
 */
export const toActionResult = async <T>(
  fn: () => Promise<T>,
): Promise<ActionResult<T>> => {
  try {
    return { ok: true, data: await fn() };
  } catch (error) {
    if (error instanceof ExpectedError) {
      return { ok: false, error: error.message };
    }
    throw error;
  }
};

/** Client-side: returns the data or throws an Error with the user-facing message. */
export const unwrapActionResult = async <T>(
  result: Promise<ActionResult<T>>,
): Promise<T> => {
  const res = await result;
  if (!res.ok) throw new Error(res.error);
  return res.data;
};
