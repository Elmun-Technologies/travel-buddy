// Admin two-step sign-in against a real Postgres (runs when DATABASE_URL is set).
import { and, eq, inArray, like } from "drizzle-orm";
import { afterAll, describe, expect, it } from "vitest";
import { adminMfa, auditLogs, rateLimits, sessions, users } from "@/db/schema";
import { getDb } from "@/lib/db";
import { totp } from "@/lib/totp";
import { applyAdminOp } from "@/modules/admin/service";
import {
  confirmEnrol,
  isEnrolled,
  recoveryLeft,
  redeemRecoveryCode,
  regenerateRecoveryCodes,
  startEnrol,
  verifyCode,
} from "./service";

const run = !!process.env.DATABASE_URL;
const made: string[] = [];

async function newUser() {
  const [u] = await getDb().insert(users).values({ locale: "uz", role: "admin" }).returning({ id: users.id });
  made.push(u.id);
  return u.id;
}
const actions = async (userId: string) =>
  (
    await getDb()
      .select({ action: auditLogs.action })
      .from(auditLogs)
      .where(eq(auditLogs.actorId, userId))
      .orderBy(auditLogs.createdAt)
  ).map((r) => r.action);
const clearLimits = (userId: string) =>
  getDb()
    .delete(rateLimits)
    .where(like(rateLimits.key, `mfa:%:${userId}:%`));

describe.runIf(run)("admin two-step sign-in (db)", () => {
  afterAll(async () => {
    await getDb().delete(auditLogs).where(inArray(auditLogs.actorId, made));
    await getDb().delete(users).where(inArray(users.id, made));
  });

  it("enrol (fresh sign-in only) → confirm → recovery codes; codes verify once; recovery codes work once; all audited", async () => {
    const id = await newUser();
    const now = Date.now();

    // an older session cannot plant an authenticator
    expect(await startEnrol(id, "admin-x", new Date(now - 20 * 60_000))).toEqual({
      ok: false,
      error: "stale_session",
    });
    const fresh = new Date(now - 60_000);
    const s1 = await startEnrol(id, "admin-x", fresh);
    if (!s1.ok) throw new Error("start");
    // starting again before confirming replaces the secret
    const s2 = await startEnrol(id, "admin-x", fresh);
    if (!s2.ok) throw new Error("restart");
    expect(s2.secret).not.toBe(s1.secret);
    expect(s2.uri).toContain(`secret=${s2.secret}`);
    const [row] = await getDb().select().from(adminMfa).where(eq(adminMfa.userId, id));
    expect(row.secretEnc).not.toContain(s2.secret); // encrypted at rest
    expect(await isEnrolled(id)).toBe(false);

    // wrong code, then the code of the first (replaced) secret: refused
    expect(await confirmEnrol(id, "000000", fresh, "1.2.3.4", now)).toEqual({ ok: false, error: "invalid" });
    expect(await confirmEnrol(id, totp(s1.secret, now), fresh, "1.2.3.4", now)).toMatchObject({ ok: false });
    const done = await confirmEnrol(id, totp(s2.secret, now), fresh, "1.2.3.4", now);
    if (!done.ok) throw new Error("confirm");
    expect(done.codes).toHaveLength(10);
    expect(await isEnrolled(id)).toBe(true);
    await clearLimits(id); // 5 tries per 5 minutes: start the next part with a clean count
    expect(await startEnrol(id, "admin-x", fresh)).toEqual({ ok: false, error: "already" });
    const [stored] = await getDb().select().from(adminMfa).where(eq(adminMfa.userId, id));
    expect(stored.recoveryHashes).toHaveLength(10);
    expect(stored.recoveryHashes).not.toContain(done.codes[0]); // only hashes are kept

    // the code used to confirm can't be replayed; the next step's code works once
    expect(await verifyCode(id, totp(s2.secret, now), "1.2.3.4", now)).toEqual({
      ok: false,
      error: "invalid",
    });
    const later = now + 30_000;
    expect(await verifyCode(id, totp(s2.secret, later), "1.2.3.4", later)).toEqual({ ok: true });
    expect(await verifyCode(id, totp(s2.secret, later), "1.2.3.4", later)).toEqual({
      ok: false,
      error: "invalid",
    });
    await clearLimits(id);

    // recovery code: once, case and dash don't matter
    const code = done.codes[3];
    expect(await redeemRecoveryCode(id, code.toUpperCase().replace("-", ""), null)).toEqual({
      ok: true,
      left: 9,
    });
    expect(await redeemRecoveryCode(id, code, null)).toEqual({ ok: false, error: "invalid" });
    expect(await recoveryLeft(id)).toBe(9);

    // a new set replaces the old one
    const fresh2 = await regenerateRecoveryCodes(id, null);
    expect(fresh2).toHaveLength(10);
    expect(await redeemRecoveryCode(id, done.codes[0], null)).toEqual({ ok: false, error: "invalid" });
    expect(await redeemRecoveryCode(id, fresh2![0], null)).toEqual({ ok: true, left: 9 });

    expect(await actions(id)).toEqual([
      "mfa.fail",
      "mfa.fail",
      "mfa.enrol",
      "mfa.fail",
      "mfa.verify",
      "mfa.fail",
      "mfa.recovery",
      "mfa.fail",
      "mfa.codes",
      "mfa.fail",
      "mfa.recovery",
    ]);
  });

  it("attempts are rate-limited (5 per 5 minutes)", async () => {
    const id = await newUser();
    const fresh = new Date();
    const s = await startEnrol(id, "admin-y", fresh);
    if (!s.ok) throw new Error("start");
    const done = await confirmEnrol(id, totp(s.secret), fresh, null);
    if (!done.ok) throw new Error("confirm");
    for (let i = 0; i < 4; i++) expect((await verifyCode(id, "111111", null)).ok).toBe(false);
    expect(await verifyCode(id, "111111", null)).toEqual({ ok: false, error: "rate_limited" });
    // even a correct recovery code waits
    expect(await redeemRecoveryCode(id, done.codes[0], null)).toEqual({ ok: false, error: "rate_limited" });
    await clearLimits(id);
    expect((await redeemRecoveryCode(id, done.codes[0], null)).ok).toBe(true);
  });

  it("another admin resets a lost authenticator (audited); passed sessions lose the check; not your own", async () => {
    const [admin, other] = [await newUser(), await newUser()];
    const fresh = new Date();
    const s = await startEnrol(other, "admin-z", fresh);
    if (!s.ok) throw new Error("start");
    expect((await confirmEnrol(other, totp(s.secret), fresh, null)).ok).toBe(true);
    await getDb()
      .insert(sessions)
      .values({
        userId: other,
        tokenHash: `test-${other}`,
        expiresAt: new Date(Date.now() + 3_600_000),
        mfaVerifiedAt: new Date(),
      });

    expect(await applyAdminOp(admin, { op: "mfa.reset", id: admin }, null)).toBe(false);
    expect(await applyAdminOp(admin, { op: "mfa.reset", id: other }, "5.6.7.8")).toBe(true);
    expect(await isEnrolled(other)).toBe(false);
    const [sess] = await getDb().select().from(sessions).where(eq(sessions.userId, other));
    expect(sess.mfaVerifiedAt).toBeNull();
    const [a] = await getDb()
      .select()
      .from(auditLogs)
      .where(and(eq(auditLogs.actorId, admin), eq(auditLogs.action, "mfa.reset")));
    expect(a).toMatchObject({ targetId: other, ip: "5.6.7.8" });
    expect(await applyAdminOp(admin, { op: "mfa.reset", id: other }, null)).toBe(false); // nothing left
  });
});
