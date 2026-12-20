import "server-only";

import { headers } from "next/headers";
import { createId } from "@paralleldrive/cuid2";
import { Temporal } from "temporal-polyfill";

import { db } from "@/prisma/db";
import { and } from "@prisma/orm-postgres/orm-client";
import {
  LOGIN_LIMITS,
  LOGIN_WINDOW_MS,
  keyKind,
  minutesUntilUnblocked,
} from "@/lib/rate-limit";

// `LoginAttempt.createdAt` is written explicitly in UTC so the window
// comparison never depends on the DB or server time zone.
const nowUtc = () => Temporal.Now.plainDateTimeISO("UTC");

const toMs = (value: Temporal.PlainDateTime) =>
  value.toZonedDateTime("UTC").epochMilliseconds;

/** Client IP set by the hosting proxy; null when unknown (then only the email key counts). */
export const getClientIp = async (): Promise<string | null> => {
  const forwarded = (await headers()).get("x-forwarded-for");
  return forwarded?.split(",")[0]?.trim() || null;
};

/**
 * Minutes the caller must wait, or null when it may try to log in.
 * Blocked as soon as any of the keys reached its limit in the window.
 */
export const getLoginBlockMinutes = async (
  keys: string[],
): Promise<number | null> => {
  const since = nowUtc().subtract({ milliseconds: LOGIN_WINDOW_MS });
  let waitMinutes: number | null = null;

  for (const key of keys) {
    const attempts = await db.orm.public.LoginAttempt.where((m) =>
      and(m.key.eq(key), m.createdAt.gte(since)),
    )
      .orderBy((m) => m.createdAt.asc())
      .limit(LOGIN_LIMITS[keyKind(key)])
      .all();

    if (attempts.length < LOGIN_LIMITS[keyKind(key)]) continue;

    const minutes = minutesUntilUnblocked(
      toMs(attempts[0].createdAt),
      Date.now(),
    );
    waitMinutes = Math.max(waitMinutes ?? 0, minutes);
  }

  return waitMinutes;
};

export const recordFailedLogin = async (keys: string[]): Promise<void> => {
  const createdAt = nowUtc();
  await Promise.all(
    keys.map((key) =>
      db.orm.public.LoginAttempt.create({ id: createId(), key, createdAt }),
    ),
  );

  // Old rows are useless: tidy them up on the way (no cron needed)
  const stale = createdAt.subtract({ days: 1 });
  await db.orm.public.LoginAttempt.where((m) => m.createdAt.lt(stale)).deleteAll();
};

/** A successful login forgives the earlier typos of that email. */
export const clearLoginAttempts = async (emailKey: string): Promise<void> => {
  await db.orm.public.LoginAttempt.where((m) => m.key.eq(emailKey)).deleteAll();
};

