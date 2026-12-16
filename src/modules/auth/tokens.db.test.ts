// Bearer tokens for the app (runs when DATABASE_URL is set, e.g. CI / local docker).
import { createHash, randomBytes } from "node:crypto";
import { eq, inArray } from "drizzle-orm";
import { afterAll, describe, expect, it } from "vitest";
import { sessions, users } from "@/db/schema";
import { getDb } from "@/lib/db";
import { loginWithTelegram } from "./service";
import { issueApiToken, revokeApiToken, verifyApiToken } from "./tokens";

const run = !!process.env.DATABASE_URL;
const base = Math.floor(Math.random() * 1e9) + 3e9;
const created: string[] = [];

async function newUser(n: number) {
  const res = await loginWithTelegram({ id: base + n }, "uz");
  if (!res.ok) throw new Error("login failed");
  created.push(res.userId);
  return res.userId;
}

describe.runIf(run)("api tokens (db)", () => {
  afterAll(async () => {
    await getDb().delete(users).where(inArray(users.id, created));
  });

  it("issues a token that verifies; only its hash is stored, as kind=api", async () => {
    const u = await newUser(1);
    const { token, expiresAt } = await issueApiToken(u, { client: "ios", ip: "1.2.3.4" });
    expect(token).toMatch(/^[A-Za-z0-9_-]{43}$/);
    expect(expiresAt.getTime() - Date.now()).toBeGreaterThan(29 * 86_400_000);
    expect(await verifyApiToken(token)).toMatchObject({ id: u, role: "traveler", phoneVerified: false });
    const [row] = await getDb().select().from(sessions).where(eq(sessions.userId, u));
    expect(row.kind).toBe("api");
    expect(row.client).toBe("ios");
    expect(row.tokenHash).not.toContain(token);
  });

  it("an expired token does not verify", async () => {
    const u = await newUser(2);
    const { token } = await issueApiToken(u, {}, new Date(Date.now() - 31 * 86_400_000));
    expect(await verifyApiToken(token)).toBeNull();
    // and it is valid right up to its expiry
    const fresh = await issueApiToken(u, {}, new Date(Date.now() - 29 * 86_400_000));
    expect(await verifyApiToken(fresh.token)).not.toBeNull();
  });

  it("revoke stops the token at once; a second revoke is a no-op", async () => {
    const u = await newUser(3);
    const { token } = await issueApiToken(u);
    const other = await issueApiToken(u);
    expect(await revokeApiToken(token)).toBe(true);
    expect(await verifyApiToken(token)).toBeNull();
    expect(await revokeApiToken(token)).toBe(false);
    expect(await verifyApiToken(other.token)).not.toBeNull(); // other devices stay signed in
  });

  it("a web cookie session is never accepted as a bearer token, nor revocable through the API", async () => {
    const u = await newUser(4);
    const cookie = randomBytes(32).toString("base64url");
    await getDb()
      .insert(sessions)
      .values({
        userId: u,
        tokenHash: createHash("sha256").update(cookie).digest("hex"),
        expiresAt: new Date(Date.now() + 86_400_000),
      });
    expect(await verifyApiToken(cookie)).toBeNull();
    expect(await revokeApiToken(cookie)).toBe(false);
  });

  it("suspended or deleted accounts lose their tokens' access; admin rights never travel over the API", async () => {
    const u = await newUser(5);
    const { token } = await issueApiToken(u);
    await getDb().update(users).set({ role: "admin" }).where(eq(users.id, u));
    expect((await verifyApiToken(token))?.role).toBe("traveler");
    await getDb().update(users).set({ status: "suspended" }).where(eq(users.id, u));
    expect(await verifyApiToken(token)).toBeNull();
    await getDb().update(users).set({ status: "active", deletedAt: new Date() }).where(eq(users.id, u));
    expect(await verifyApiToken(token)).toBeNull();
  });

  it("rejects malformed tokens without a query", async () => {
    expect(await verifyApiToken("")).toBeNull();
    expect(await verifyApiToken("x".repeat(44))).toBeNull();
    expect(await verifyApiToken("not a token!")).toBeNull();
  });
});
