"use server";

import { redirect } from "next/navigation";
import { updateTag } from "next/cache";
import bcrypt from "bcrypt";
import { createId } from "@paralleldrive/cuid2";
import { Temporal } from "temporal-polyfill";

import { db } from "@/prisma/db";
import { and, or, not } from "@prisma/orm-postgres/orm-client";
import { createSession, deleteSession } from "@/lib/session";
import { verifySession } from "@/lib/dal";
import { animeTag, tableSettingsTag, userTag } from "@/lib/cache-tags";
import { getUniqueViolation } from "@/lib/errors";
import {
  clearLoginAttempts,
  getClientIp,
  getLoginBlockMinutes,
  recordFailedLogin,
} from "@/lib/login-attempts";
import { loginKey, loginKeys, tooManyAttemptsMessage } from "@/lib/rate-limit";
import { NAVIGATION_LINKS } from "@/constants";
import { DEFAULT_TABLE_SETTINGS } from "@/constants/anime";
import {
  DeleteAccountSchema,
  LoginSchema,
  RegisterSchema,
  UpdatePasswordSchema,
  UpdateUsernameSchema,
} from "@/validation-schemas/auth";

const EMAIL_TAKEN = "This email is already registered";
const USERNAME_TAKEN = "This username is already taken";

export type AuthFormState =
  | {
      errors?: Record<string, string[]>;
      message?: string;
    }
  | undefined;

// A real hash to compare against when the email is unknown, so the response
// time does not reveal which emails are registered.
let dummyHash: Promise<string> | undefined;
const getDummyHash = () => (dummyHash ??= bcrypt.hash("not-a-real-password", 12));

export const login = async (
  state: AuthFormState,
  formData: FormData,
): Promise<AuthFormState> => {
  const validated = LoginSchema.safeParse({
    email: formData.get("email"),
    password: formData.get("password"),
  });

  if (!validated.success) {
    return { errors: validated.error.flatten().fieldErrors };
  }

  const { email, password } = validated.data;

  const keys = loginKeys(email, await getClientIp());
  const blockedMinutes = await getLoginBlockMinutes(keys);
  if (blockedMinutes !== null) {
    return { message: tooManyAttemptsMessage(blockedMinutes) };
  }

  const user = await db.orm.public.User.where({ email }).first();

  const passwordMatch = await bcrypt.compare(
    password,
    user?.passwordHash ?? (await getDummyHash()),
  );

  if (!user || !passwordMatch) {
    await recordFailedLogin(keys);
    return { message: "Invalid email or password" };
  }

  await clearLoginAttempts(loginKey("email", email));
  await createSession(user.id, user.sessionVersion);
  redirect(NAVIGATION_LINKS.home);
};

export const register = async (
  state: AuthFormState,
  formData: FormData,
): Promise<AuthFormState> => {
  const validated = RegisterSchema.safeParse({
    email: formData.get("email"),
    username: formData.get("username"),
    password: formData.get("password"),
  });

  if (!validated.success) {
    return { errors: validated.error.flatten().fieldErrors };
  }

  const { email, username, password } = validated.data;

  // Check uniqueness
  const existing = await db.orm.public.User.where((m) =>
    or(m.email.eq(email), m.username.eq(username)),
  ).first();

  if (existing) {
    if (existing.email === email) {
      return { errors: { email: [EMAIL_TAKEN] } };
    }
    return { errors: { username: [USERNAME_TAKEN] } };
  }

  const passwordHash = await bcrypt.hash(password, 12);

  // Both rows or none: a failure must not leave a user without settings
  let user: { id: string; sessionVersion: number };
  try {
    user = await db.transaction(async (tx) => {
      const created = await tx.orm.public.User.create({
        id: createId(),
        email,
        username,
        passwordHash,
        updatedAt: Temporal.Now.plainDateTimeISO(),
      });

      await tx.orm.public.TableSettings.create({
        id: createId(),
        userId: created.id,
        ...DEFAULT_TABLE_SETTINGS,
        updatedAt: Temporal.Now.plainDateTimeISO(),
      });

      return created;
    });
  } catch (error) {
    // Someone registered the same email/username between the check and the insert
    const violation = getUniqueViolation(error);
    if (violation) {
      return violation.constraint?.includes("username")
        ? { errors: { username: [USERNAME_TAKEN] } }
        : { errors: { email: [EMAIL_TAKEN] } };
    }
    throw error;
  }

  await createSession(user.id, user.sessionVersion);
  redirect(NAVIGATION_LINKS.home);
};

export const logout = async (): Promise<void> => {
  await deleteSession();
  redirect(NAVIGATION_LINKS.login);
};

export const updateUsername = async (
  state: AuthFormState,
  formData: FormData,
): Promise<AuthFormState> => {
  const { userId } = await verifySession();

  const validated = UpdateUsernameSchema.safeParse({
    username: formData.get("username"),
  });

  if (!validated.success) {
    return { errors: validated.error.flatten().fieldErrors };
  }

  const { username } = validated.data;

  // Check if username is taken by another user
  const existing = await db.orm.public.User.where((m) =>
    and(m.username.eq(username), not(m.id.eq(userId))),
  ).first();

  if (existing) {
    return { errors: { username: [USERNAME_TAKEN] } };
  }

  try {
    await db.orm.public.User.where({ id: userId }).update({
      username,
      updatedAt: Temporal.Now.plainDateTimeISO(),
    });
  } catch (error) {
    if (getUniqueViolation(error)) {
      return { errors: { username: [USERNAME_TAKEN] } };
    }
    throw error;
  }
  updateTag(userTag(userId));

  return { message: "✅ Username updated successfully" };
};

export const updatePassword = async (
  state: AuthFormState,
  formData: FormData,
): Promise<AuthFormState> => {
  const { userId } = await verifySession();

  const validated = UpdatePasswordSchema.safeParse({
    currentPassword: formData.get("currentPassword"),
    newPassword: formData.get("newPassword"),
    confirmPassword: formData.get("confirmPassword"),
  });

  if (!validated.success) {
    return { errors: validated.error.flatten().fieldErrors };
  }

  const { currentPassword, newPassword } = validated.data;

  const user = await db.orm.public.User.where({ id: userId }).first();
  if (!user) return { message: "User not found" };

  const match = await bcrypt.compare(currentPassword, user.passwordHash);
  if (!match) {
    return { errors: { currentPassword: ["Incorrect current password"] } };
  }

  const passwordHash = await bcrypt.hash(newPassword, 12);
  const updated = await db.orm.public.User.where({ id: userId }).update({
    passwordHash,
    // Every other device is logged out; this one gets a fresh session below
    sessionVersion: user.sessionVersion + 1,
    updatedAt: Temporal.Now.plainDateTimeISO(),
  });
  if (!updated) return { message: "User not found" };

  updateTag(userTag(userId));
  await createSession(userId, updated.sessionVersion);

  return { message: "✅ Password updated. Other devices were logged out." };
};

/** Logs out every other device (this one stays signed in). */
export const logoutOtherDevices = async (): Promise<AuthFormState> => {
  const { userId } = await verifySession();

  const user = await db.orm.public.User.where({ id: userId }).first();
  if (!user) return { message: "User not found" };

  const updated = await db.orm.public.User.where({ id: userId }).update({
    sessionVersion: user.sessionVersion + 1,
    updatedAt: Temporal.Now.plainDateTimeISO(),
  });
  if (!updated) return { message: "User not found" };

  updateTag(userTag(userId));
  await createSession(userId, updated.sessionVersion);

  return { message: "✅ Logged out of all other devices" };
};

/** Deletes the account with its anime list and settings. Needs the password. */
export const deleteAccount = async (
  state: AuthFormState,
  formData: FormData,
): Promise<AuthFormState> => {
  const { userId } = await verifySession();

  const validated = DeleteAccountSchema.safeParse({
    password: formData.get("password"),
  });

  if (!validated.success) {
    return { errors: validated.error.flatten().fieldErrors };
  }

  const user = await db.orm.public.User.where({ id: userId }).first();
  if (!user) return { message: "User not found" };

  const match = await bcrypt.compare(validated.data.password, user.passwordHash);
  if (!match) {
    return { errors: { password: ["Incorrect password"] } };
  }

  // Children first (the foreign keys restrict), all or nothing
  await db.transaction(async (tx) => {
    await tx.orm.public.Anime.where({ userId }).deleteAll();
    await tx.orm.public.TableSettings.where({ userId }).deleteAll();
    await tx.orm.public.User.where({ id: userId }).delete();
  });

  await clearLoginAttempts(loginKey("email", user.email));

  updateTag(animeTag(userId));
  updateTag(tableSettingsTag(userId));
  updateTag(userTag(userId));

  await deleteSession();
  redirect(NAVIGATION_LINKS.register);
};
