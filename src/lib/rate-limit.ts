/**
 * Pure rules of the login throttle (no I/O, unit-tested). The attempts
 * themselves live in the `LoginAttempt` table, see `login-attempts.ts`.
 */

export const LOGIN_WINDOW_MS = 15 * 60 * 1000;

/** Failed attempts allowed per window, by kind of key */
export const LOGIN_LIMITS = { email: 5, ip: 20 } as const;

export type LoginKeyKind = keyof typeof LOGIN_LIMITS;

export const loginKey = (kind: LoginKeyKind, value: string): string =>
  `${kind}:${value.trim().toLowerCase()}`;

/** The keys one login attempt counts against; no IP key when the IP is unknown. */
export const loginKeys = (email: string, ip: string | null): string[] => [
  loginKey("email", email),
  ...(ip ? [loginKey("ip", ip)] : []),
];

/** Kind of a key made by `loginKey`. */
export const keyKind = (key: string): LoginKeyKind =>
  key.startsWith("ip:") ? "ip" : "email";

/**
 * Whole minutes (at least 1) until the oldest counted attempt leaves the
 * window, i.e. until one more attempt is allowed.
 */
export const minutesUntilUnblocked = (
  oldestAttemptMs: number,
  nowMs: number,
  windowMs: number = LOGIN_WINDOW_MS,
): number => Math.max(1, Math.ceil((oldestAttemptMs + windowMs - nowMs) / 60_000));

export const tooManyAttemptsMessage = (minutes: number): string =>
  `Too many failed attempts. Try again in ${minutes} ${minutes === 1 ? "minute" : "minutes"}.`;
