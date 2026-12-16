import "server-only";
import { createHash, randomBytes } from "node:crypto";
import { and, eq, gt, isNull } from "drizzle-orm";
import { sessions, users } from "@/db/schema";
import { getDb } from "@/lib/db";
import type { SessionUser } from "@/lib/session";

// Bearer tokens for the native app (/api/v1). Same table and design as the web cookie session
// (random 32 bytes, only the SHA-256 is stored, 30 days), told apart by sessions.kind = "api".
export const API_TOKEN_TTL_DAYS = 30;

const hash = (token: string) => createHash("sha256").update(token).digest("hex");
// base64url of 32 random bytes is always 43 characters.
const TOKEN_RE = /^[A-Za-z0-9_-]{43}$/;

export type ApiTokenMeta = { client?: string | null; ip?: string; userAgent?: string | null };

/** Call only after the identity was proven (verified Telegram login). The raw token is returned once. */
export async function issueApiToken(userId: string, meta: ApiTokenMeta = {}, now = new Date()) {
  const token = randomBytes(32).toString("base64url");
  const expiresAt = new Date(now.getTime() + API_TOKEN_TTL_DAYS * 86_400_000);
  await getDb()
    .insert(sessions)
    .values({
      userId,
      tokenHash: hash(token),
      expiresAt,
      kind: "api",
      client: meta.client?.slice(0, 40) ?? null,
      ip: meta.ip,
      userAgent: meta.userAgent?.slice(0, 300),
    });
  return { token, expiresAt };
}

/**
 * The person behind a bearer token, or null: unknown, expired, revoked, a web cookie token, or the
 * account is suspended/deleted. Admin rights never travel over the API (they need a fresh web login).
 */
export async function verifyApiToken(token: string, now = new Date()): Promise<SessionUser | null> {
  if (!TOKEN_RE.test(token)) return null;
  const [row] = await getDb()
    .select({ id: users.id, role: users.role, phoneVerified: users.phoneVerified })
    .from(sessions)
    .innerJoin(users, eq(users.id, sessions.userId))
    .where(
      and(
        eq(sessions.tokenHash, hash(token)),
        eq(sessions.kind, "api"),
        gt(sessions.expiresAt, now),
        eq(users.status, "active"),
        isNull(users.deletedAt),
      ),
    );
  if (!row) return null;
  return { ...row, role: row.role === "admin" ? "traveler" : row.role };
}

/** Sign this device out. True if a live API token was removed. */
export async function revokeApiToken(token: string) {
  if (!TOKEN_RE.test(token)) return false;
  const rows = await getDb()
    .delete(sessions)
    .where(and(eq(sessions.tokenHash, hash(token)), eq(sessions.kind, "api")))
    .returning({ id: sessions.id });
  return rows.length > 0;
}
