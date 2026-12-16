import "server-only";
import { createHash, randomBytes } from "node:crypto";
import { and, eq, gt, isNull } from "drizzle-orm";
import { cookies } from "next/headers";
import { connection } from "next/server";
import { cache } from "react";
import { authAccounts, sessions, users } from "@/db/schema";
import { getDb } from "./db";

const COOKIE = "tb_session";
const TTL_DAYS = 30;

const hash = (token: string) => createHash("sha256").update(token).digest("hex");
const secure = () => (process.env.APP_URL ?? "").startsWith("https://");

export type SessionUser = {
  id: string;
  role: "traveler" | "agency_member" | "admin";
  phoneVerified: boolean;
};

export async function createSession(userId: string, meta: { ip?: string; userAgent?: string } = {}) {
  const token = randomBytes(32).toString("base64url");
  const expiresAt = new Date(Date.now() + TTL_DAYS * 86_400_000);
  await getDb()
    .insert(sessions)
    .values({
      userId,
      tokenHash: hash(token),
      expiresAt,
      ip: meta.ip,
      userAgent: meta.userAgent?.slice(0, 300),
    });
  // SameSite=None + Partitioned so the session also works inside web.telegram.org's Mini App iframe.
  // Server Actions are still CSRF-protected by Next's Origin check.
  (await cookies()).set(COOKIE, token, {
    httpOnly: true,
    secure: secure(),
    sameSite: secure() ? "none" : "lax",
    partitioned: secure(),
    path: "/",
    expires: expiresAt,
  });
}

/** Current user or null. Cached per request. */
export const getSessionUser = cache(async (): Promise<SessionUser | null> => {
  // Request-time only (expiry check uses the clock; keeps session reads out of runtime prefetch).
  await connection();
  const token = (await cookies()).get(COOKIE)?.value;
  if (!token) return null;
  const [row] = await getDb()
    .select({
      id: users.id,
      role: users.role,
      phoneVerified: users.phoneVerified,
      sessionCreatedAt: sessions.createdAt,
    })
    .from(sessions)
    .innerJoin(users, eq(users.id, sessions.userId))
    .where(
      and(
        eq(sessions.tokenHash, hash(token)),
        eq(sessions.kind, "web"), // a mobile bearer token pasted into a cookie is not a web session
        gt(sessions.expiresAt, new Date()),
        eq(users.status, "active"),
        isNull(users.deletedAt),
      ),
    );
  if (!row) return null;
  const { sessionCreatedAt, ...user } = row;
  if (user.role === "admin" && !(await adminStillValid(user.id, sessionCreatedAt))) user.role = "traveler";
  return user;
});

const ADMIN_SESSION_HOURS = 12;

/**
 * Admin rights hold only while the person's Telegram id is still in ADMIN_TELEGRAM_IDS (removal works at
 * once, without waiting for a new login) and only on a session younger than 12 hours: ID documents sit
 * behind this, so a stolen 30-day cookie must not keep admin access. The person stays signed in as a
 * traveler; signing in again with Telegram restores admin.
 */
async function adminStillValid(userId: string, sessionCreatedAt: Date) {
  if (Date.now() - sessionCreatedAt.getTime() > ADMIN_SESSION_HOURS * 3_600_000) return false;
  const [tg] = await getDb()
    .select({ id: authAccounts.providerUserId })
    .from(authAccounts)
    .where(and(eq(authAccounts.userId, userId), eq(authAccounts.provider, "telegram")));
  const list = (process.env.ADMIN_TELEGRAM_IDS ?? "")
    .split(",")
    .map((x) => x.trim())
    .filter(Boolean);
  return !!tg && list.includes(tg.id);
}

export async function destroySession() {
  const jar = await cookies();
  const token = jar.get(COOKIE)?.value;
  if (token)
    await getDb()
      .delete(sessions)
      .where(eq(sessions.tokenHash, hash(token)));
  jar.delete({
    name: COOKIE,
    path: "/",
    secure: secure(),
    sameSite: secure() ? "none" : "lax",
    partitioned: secure(),
  });
}
