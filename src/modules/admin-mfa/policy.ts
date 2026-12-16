// Admin two-step sign-in: who gets the admin panel. Pure, so it is unit-tested without a database.
//
// Admin rights already need a Telegram id in ADMIN_TELEGRAM_IDS and a session younger than 12 hours
// (src/lib/session.ts). On top of that:
//   off    — no authenticator set up and ADMIN_2FA_REQUIRED is not "1": admin (may set one up).
//   enrol  — ADMIN_2FA_REQUIRED=1 and no authenticator yet: must set one up first.
//   verify — an authenticator is set up but this session has not passed a code: must enter one.
//   done   — set up and this session passed a code: admin.
// Once a person has set up an authenticator it is always required for them, flag or not.

export type MfaState = "off" | "enrol" | "verify" | "done";

export const mfaRequired = (env: Record<string, string | undefined> = process.env) =>
  env.ADMIN_2FA_REQUIRED === "1";

/** A first set-up needs a fresh Telegram sign-in (a stolen older cookie can't plant its own authenticator). */
export const ENROL_FRESH_MINUTES = 15;

export function mfaState(o: { required: boolean; enrolled: boolean; verified: boolean }): MfaState {
  if (o.enrolled) return o.verified ? "done" : "verify";
  return o.required ? "enrol" : "off";
}

export const isAdminState = (s: MfaState) => s === "off" || s === "done";

export const freshForEnrol = (sessionAt: Date, now = Date.now()) =>
  now - sessionAt.getTime() <= ENROL_FRESH_MINUTES * 60_000;
