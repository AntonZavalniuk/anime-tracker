export const DEFAULT_ERROR_MESSAGE = "Something went wrong. Please try again.";

/** Human-readable message for an unknown thrown value. */
export const getErrorMessage = (
  error: unknown,
  fallback: string = DEFAULT_ERROR_MESSAGE,
): string => (error instanceof Error && error.message ? error.message : fallback);

type DbErrorShape = {
  sqlState?: string;
  code?: string;
  constraint?: string;
  cause?: unknown;
};

/** Postgres unique violation (SQLSTATE 23505), also when wrapped in a `cause`. */
export const getUniqueViolation = (
  error: unknown,
): { constraint: string | null } | null => {
  let current: unknown = error;
  for (let depth = 0; current && depth < 5; depth++) {
    const { sqlState, code, constraint, cause } = current as DbErrorShape;
    if (sqlState === "23505" || code === "23505") {
      return { constraint: constraint ?? null };
    }
    current = cause;
  }
  return null;
};

export const isUniqueViolation = (error: unknown): boolean =>
  getUniqueViolation(error) !== null;
