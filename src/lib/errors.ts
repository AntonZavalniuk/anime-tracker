export const DEFAULT_ERROR_MESSAGE = "Something went wrong. Please try again.";

/** Human-readable message for an unknown thrown value. */
export const getErrorMessage = (
  error: unknown,
  fallback: string = DEFAULT_ERROR_MESSAGE,
): string => (error instanceof Error && error.message ? error.message : fallback);
