import "server-only";
import { createCipheriv, createDecipheriv, createHash, randomBytes } from "node:crypto";
import { and, eq, isNotNull, isNull, lt, or, sql } from "drizzle-orm";
import { adminMfa, auditLogs, sessions } from "@/db/schema";
import { APP_NAME } from "@/lib/config";
import { type DbOrTx, getDb } from "@/lib/db";
import { rateLimit } from "@/lib/rate-limit";
import { newTotpSecret, otpauthUri, verifyTotp } from "@/lib/totp";
import { freshForEnrol } from "./policy";

// Admin two-step sign-in (TOTP, RFC 6238): enrolment, codes, one-time recovery codes. ID documents and
// every moderation action sit behind the admin panel, so a stolen Telegram session alone is not enough.

export const RECOVERY_CODES = 10;
// 5 tries per 5 minutes and 20 per day for each admin (codes and recovery codes together).
const LIMITS: [string, number, number][] = [
  ["mfa:user", 5, 300],
  ["mfa:day", 20, 86_400],
];

// ---------- secret at rest: AES-256-GCM, key = SHA-256(ADMIN_TOTP_KEY) ----------

const DEV_KEY = "dev-only-admin-totp-key"; // development and tests only; production refuses it

function key() {
  const raw = process.env.ADMIN_TOTP_KEY || (process.env.APP_ENV === "production" ? "" : DEV_KEY);
  return raw ? createHash("sha256").update(raw).digest() : null;
}

/** Can authenticators be set up here? Production needs ADMIN_TOTP_KEY. */
export const mfaConfigured = () => key() !== null;

export function sealSecret(secret: string) {
  const k = key();
  if (!k) throw new Error("ADMIN_TOTP_KEY is not set");
  const iv = randomBytes(12);
  const c = createCipheriv("aes-256-gcm", k, iv);
  const enc = Buffer.concat([c.update(secret, "utf8"), c.final()]);
  return `v1:${Buffer.concat([iv, c.getAuthTag(), enc]).toString("base64")}`;
}

export function openSecret(sealed: string) {
  const k = key();
  if (!k || !sealed.startsWith("v1:")) return null;
  try {
    const buf = Buffer.from(sealed.slice(3), "base64");
    const d = createDecipheriv("aes-256-gcm", k, buf.subarray(0, 12));
    d.setAuthTag(buf.subarray(12, 28));
    return Buffer.concat([d.update(buf.subarray(28)), d.final()]).toString("utf8");
  } catch {
    return null; // wrong key (ADMIN_TOTP_KEY changed) or tampered value
  }
}

// ---------- recovery codes ----------

const normalize = (code: string) => code.toLowerCase().replace(/[^a-z0-9]/g, "");
export const hashRecovery = (code: string) => createHash("sha256").update(normalize(code)).digest("hex");

/** "k7m2q-x9p4t": 10 characters from 32 (50 bits), easy to type. */
export function newRecoveryCodes(n = RECOVERY_CODES) {
  const abc = "abcdefghjkmnpqrstuvwxyz23456789"; // no 0/o, 1/l/i
  return Array.from({ length: n }, () => {
    const b = randomBytes(10);
    const s = Array.from(b, (x) => abc[x % abc.length]).join("");
    return `${s.slice(0, 5)}-${s.slice(5)}`;
  });
}

// ---------- audit ----------

type MfaAction = "mfa.enrol" | "mfa.verify" | "mfa.fail" | "mfa.recovery" | "mfa.codes";

async function audit(
  db: DbOrTx,
  userId: string,
  action: MfaAction,
  ip: string | null,
  meta: Record<string, unknown> = {},
) {
  await db
    .insert(auditLogs)
    .values({ actorId: userId, action, targetType: "mfa", targetId: userId, meta, ip });
}

async function allowed(userId: string) {
  for (const [k, n, sec] of LIMITS) if (!(await rateLimit(`${k}:${userId}`, n, sec))) return false;
  return true;
}

// ---------- state ----------

/** Has this person a confirmed authenticator? */
export async function isEnrolled(userId: string) {
  const [r] = await getDb()
    .select({ at: adminMfa.enrolledAt })
    .from(adminMfa)
    .where(eq(adminMfa.userId, userId));
  return !!r?.at;
}

export async function recoveryLeft(userId: string) {
  const [r] = await getDb()
    .select({ n: sql<number>`cardinality(${adminMfa.recoveryHashes})` })
    .from(adminMfa)
    .where(eq(adminMfa.userId, userId));
  return r?.n ?? 0;
}

export type EnrolStart =
  | { ok: true; secret: string; uri: string }
  | { ok: false; error: "already" | "stale_session" | "not_configured" };

/**
 * Step 1 of set-up: a new secret (replacing an unconfirmed one). Only on a fresh Telegram sign-in,
 * so an older stolen cookie cannot plant its own authenticator.
 */
export async function startEnrol(userId: string, account: string, sessionAt: Date): Promise<EnrolStart> {
  if (!mfaConfigured()) return { ok: false, error: "not_configured" };
  if (await isEnrolled(userId)) return { ok: false, error: "already" };
  if (!freshForEnrol(sessionAt)) return { ok: false, error: "stale_session" };
  const secret = newTotpSecret();
  const secretEnc = sealSecret(secret);
  await getDb()
    .insert(adminMfa)
    .values({ userId, secretEnc, enrolledAt: null, lastStep: null, recoveryHashes: [] })
    .onConflictDoUpdate({
      target: adminMfa.userId,
      set: { secretEnc, lastStep: null, recoveryHashes: [] },
      setWhere: isNull(adminMfa.enrolledAt),
    });
  return { ok: true, secret, uri: otpauthUri(secret, account, APP_NAME) };
}

export type CodeResult<T = object> =
  | ({ ok: true } & T)
  | { ok: false; error: "rate_limited" | "invalid" | "not_enrolled" | "not_configured" | "stale_session" };

/** Step 2 of set-up: the first code from the app proves it works. Returns the recovery codes (shown once). */
export async function confirmEnrol(
  userId: string,
  code: string,
  sessionAt: Date,
  ip: string | null,
  now = Date.now(),
): Promise<CodeResult<{ codes: string[] }>> {
  if (!freshForEnrol(sessionAt, now)) return { ok: false, error: "stale_session" };
  if (!(await allowed(userId))) return { ok: false, error: "rate_limited" };
  const [row] = await getDb().select().from(adminMfa).where(eq(adminMfa.userId, userId));
  if (!row || row.enrolledAt) return { ok: false, error: "not_enrolled" };
  const secret = openSecret(row.secretEnc);
  if (!secret) return { ok: false, error: "not_configured" };
  const step = verifyTotp(secret, code, now);
  if (step === null) {
    await audit(getDb(), userId, "mfa.fail", ip, { during: "enrol" });
    return { ok: false, error: "invalid" };
  }
  const codes = newRecoveryCodes();
  return getDb().transaction(async (tx) => {
    const r = await tx
      .update(adminMfa)
      .set({ enrolledAt: new Date(), lastStep: step, recoveryHashes: codes.map(hashRecovery) })
      .where(and(eq(adminMfa.userId, userId), isNull(adminMfa.enrolledAt)))
      .returning({ id: adminMfa.userId });
    if (!r.length) return { ok: false as const, error: "not_enrolled" as const };
    await audit(tx, userId, "mfa.enrol", ip);
    return { ok: true as const, codes };
  });
}

/** Every admin session: the current code from the app. The same code is never accepted twice. */
export async function verifyCode(
  userId: string,
  code: string,
  ip: string | null,
  now = Date.now(),
): Promise<CodeResult> {
  if (!(await allowed(userId))) return { ok: false, error: "rate_limited" };
  const [row] = await getDb()
    .select()
    .from(adminMfa)
    .where(and(eq(adminMfa.userId, userId), isNotNull(adminMfa.enrolledAt)));
  if (!row) return { ok: false, error: "not_enrolled" };
  const secret = openSecret(row.secretEnc);
  if (!secret) return { ok: false, error: "not_configured" };
  const step = verifyTotp(secret, code, now);
  // replay: the step must be newer than the last accepted one (checked again in the update)
  const r =
    step === null
      ? []
      : await getDb()
          .update(adminMfa)
          .set({ lastStep: step })
          .where(and(eq(adminMfa.userId, userId), or(isNull(adminMfa.lastStep), lt(adminMfa.lastStep, step))))
          .returning({ id: adminMfa.userId });
  if (!r.length) {
    await audit(getDb(), userId, "mfa.fail", ip, { during: "verify", replay: step !== null });
    return { ok: false, error: "invalid" };
  }
  await audit(getDb(), userId, "mfa.verify", ip);
  return { ok: true };
}

/** Phone lost: one recovery code instead of a code from the app. Each works once. */
export async function redeemRecoveryCode(
  userId: string,
  code: string,
  ip: string | null,
): Promise<CodeResult<{ left: number }>> {
  if (!(await allowed(userId))) return { ok: false, error: "rate_limited" };
  const h = hashRecovery(code);
  const r = await getDb()
    .update(adminMfa)
    .set({ recoveryHashes: sql`array_remove(${adminMfa.recoveryHashes}, ${h})` })
    .where(
      and(
        eq(adminMfa.userId, userId),
        isNotNull(adminMfa.enrolledAt),
        sql`${h} = any(${adminMfa.recoveryHashes})`,
      ),
    )
    .returning({ left: sql<number>`cardinality(${adminMfa.recoveryHashes})` });
  if (!r.length) {
    await audit(getDb(), userId, "mfa.fail", ip, { during: "recovery" });
    return { ok: false, error: "invalid" };
  }
  await audit(getDb(), userId, "mfa.recovery", ip, { left: r[0].left });
  return { ok: true, left: r[0].left };
}

/** A verified admin replaces their recovery codes (the old ones stop working). */
export async function regenerateRecoveryCodes(userId: string, ip: string | null) {
  const codes = newRecoveryCodes();
  return getDb().transaction(async (tx) => {
    const r = await tx
      .update(adminMfa)
      .set({ recoveryHashes: codes.map(hashRecovery) })
      .where(and(eq(adminMfa.userId, userId), isNotNull(adminMfa.enrolledAt)))
      .returning({ id: adminMfa.userId });
    if (!r.length) return null;
    await audit(tx, userId, "mfa.codes", ip);
    return codes;
  });
}

/**
 * Another admin's authenticator is removed (lost phone and recovery codes). Inside the admin op's
 * transaction, which writes the audit row. Their sessions lose the passed check at once.
 */
export async function resetMfa(tx: DbOrTx, userId: string) {
  const r = await tx.delete(adminMfa).where(eq(adminMfa.userId, userId)).returning({ id: adminMfa.userId });
  await tx.update(sessions).set({ mfaVerifiedAt: null }).where(eq(sessions.userId, userId));
  return r.length > 0;
}
