import "server-only";

import { cache } from "react";
import { cacheLife, cacheTag } from "next/cache";
import { redirect } from "next/navigation";
import { getSession } from "@/lib/session";
import { NAVIGATION_LINKS, SESSION_EXPIRED_PARAM } from "@/constants";
import { db } from "@/prisma/db";
import { userTag } from "@/lib/cache-tags";

/** Where to send a session that is no longer valid (the proxy lets it through to the form). */
const SESSION_EXPIRED_URL = `${NAVIGATION_LINKS.login}?${SESSION_EXPIRED_PARAM}=1`;

/** The profile of a user, cached until `updateUsername` expires its tag. */
const loadUser = async (userId: string) => {
  "use cache";
  cacheLife("days");
  cacheTag(userTag(userId));

  const user = await db.orm.public.User.where({ id: userId }).first();
  if (!user) return null;

  const { id, email, username, sessionVersion } = user;
  return { id, email, username, sessionVersion };
};

/**
 * The signed-in user, or null when there is no session, the account is gone,
 * or the session was invalidated (password change, "log out everywhere").
 * The profile comes from the cache, so this is not a DB trip on every call.
 */
export const getCurrentUser = cache(async () => {
  // The session is read here: a cached function can't read cookies
  const session = await getSession();
  if (!session?.userId) return null;

  const user = await loadUser(session.userId);
  if (!user || user.sessionVersion !== session.sessionVersion) return null;

  return user;
});

/**
 * User id from the session cookie alone (signature only, no DB). Pair it with
 * `getCurrentUser()` in the same `Promise.all` to validate the session without
 * making the page wait for it first.
 */
export const readSessionUserId = cache(async () => {
  const session = await getSession();

  if (!session?.userId) {
    redirect(NAVIGATION_LINKS.login);
  }

  return session.userId;
});

/** Fully checked session for actions and API routes; redirects when invalid. */
export const verifySession = cache(async () => {
  const user = await getCurrentUser();

  if (!user) {
    redirect(SESSION_EXPIRED_URL);
  }

  return { userId: user.id };
});

export const redirectIfAuthenticated = async () => {
  if (await getCurrentUser()) {
    redirect(NAVIGATION_LINKS.home);
  }
};

export const AuthCheck = async () => {
  await redirectIfAuthenticated();
  return null;
};

/** Redirect target for a session that failed validation. */
export const redirectToExpiredSession = (): never =>
  redirect(SESSION_EXPIRED_URL);

export type SessionUser = NonNullable<
  Awaited<ReturnType<typeof getCurrentUser>>
>;
