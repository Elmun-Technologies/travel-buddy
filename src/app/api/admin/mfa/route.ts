import { authedJson, clientIp, json } from "@/lib/api";
import { markSessionMfaVerified } from "@/lib/session";
import { mfaOp } from "@/modules/admin-mfa/schema";
import {
  confirmEnrol,
  regenerateRecoveryCodes,
  startEnrol,
  redeemRecoveryCode,
  verifyCode,
} from "@/modules/admin-mfa/service";

// Admin two-step sign-in. Only people whose admin rights are otherwise valid (ADMIN_TELEGRAM_IDS,
// session < 12 h) get here; everyone else gets the same 404 as the panel. Attempts are rate-limited
// and every result is written to audit_logs.
export async function POST(req: Request) {
  const r = await authedJson(req, 1_024);
  if (!r.ok) return r.res;
  const { user } = r.value;
  const mfa = user.adminMfa;
  if (!mfa) return json({ error: "not_found" }, 404);
  const op = mfaOp.safeParse(r.value.body);
  if (!op.success) return json({ error: "invalid" }, 422);
  const ip = clientIp(req.headers);
  const fail = (error: string) =>
    json({ error }, error === "rate_limited" ? 429 : error === "invalid" ? 422 : 409);

  switch (op.data.op) {
    case "enrol.start": {
      if (mfa.state !== "enrol" && mfa.state !== "off") return fail("state");
      const res = await startEnrol(user.id, `admin-${user.id.slice(0, 8)}`, mfa.sessionAt);
      return res.ok ? json({ secret: res.secret, uri: res.uri }) : fail(res.error);
    }
    case "enrol.confirm": {
      if (mfa.state !== "enrol" && mfa.state !== "off") return fail("state");
      const res = await confirmEnrol(user.id, op.data.code, mfa.sessionAt, ip);
      if (!res.ok) return fail(res.error);
      await markSessionMfaVerified();
      return json({ codes: res.codes });
    }
    case "verify": {
      if (mfa.state !== "verify") return fail("state");
      const res = await verifyCode(user.id, op.data.code, ip);
      if (!res.ok) return fail(res.error);
      await markSessionMfaVerified();
      return json({ ok: true });
    }
    case "recover": {
      if (mfa.state !== "verify") return fail("state");
      const res = await redeemRecoveryCode(user.id, op.data.code, ip);
      if (!res.ok) return fail(res.error);
      await markSessionMfaVerified();
      return json({ left: res.left });
    }
    case "codes.new": {
      if (mfa.state !== "done") return fail("state");
      const codes = await regenerateRecoveryCodes(user.id, ip);
      return codes ? json({ codes }) : fail("not_enrolled");
    }
  }
}
