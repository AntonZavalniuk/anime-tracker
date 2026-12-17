import "server-only";

import { cache } from "react";
import { cacheLife, cacheTag } from "next/cache";
import { redirect } from "next/navigation";
import { getSession } from "@/lib/session";
import { NAVIGATION_LINKS } from "@/constants";
import { db } from "@/prisma/db";
import { userTag } from "@/lib/cache-tags";

export const verifySession = cache(async () => {
  const session = await getSession();

  if (!session?.userId) {
    redirect(NAVIGATION_LINKS.login);
  }

  return { userId: session.userId };
});

export const redirectIfAuthenticated = async () => {
  const session = await getSession();

  if (session?.userId) {
    redirect(NAVIGATION_LINKS.home);
  }
};

export const AuthCheck = async () => {
  await redirectIfAuthenticated();
  return null;
};

/** The profile of a user, cached until `updateUsername` expires its tag. */
const loadUser = async (userId: string) => {
  "use cache";
  cacheLife("days");
  cacheTag(userTag(userId));

  const user = await db.orm.public.User.where({ id: userId }).first();
  if (!user) return null;

  const { id, email, username } = user;
  return { id, email, username };
};

export const getCurrentUser = cache(async () => {
  // The session is read here: a cached function can't read cookies
  const session = await getSession();
  if (!session?.userId) return null;

  return loadUser(session.userId);
});

export type SessionUser = NonNullable<
  Awaited<ReturnType<typeof getCurrentUser>>
>;
