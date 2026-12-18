import "server-only";
import { cookies, headers } from "next/headers";
import type { Locale } from "@/i18n/routing";
import { clientIp } from "@/lib/api";
import { rateLimit } from "@/lib/rate-limit";
import { parseSource, readSourceCookie, SOURCE_COOKIE, sourceProps } from "@/lib/source";
import { createSession } from "@/lib/session";
import { track } from "@/lib/track";
import { getOwnProfile } from "@/modules/profiles/service";
import { loginWithGoogle, loginWithTelegram } from "./service";
import type { TelegramUser } from "./telegram";

export const botToken = () => process.env.TELEGRAM_BOT_TOKEN ?? "";

export async function clientMeta() {
  const h = await headers();
  return {
    ip: clientIp(h),
    userAgent: h.get("user-agent") ?? undefined,
  };
}

/**
 * Login limits: per account (10 per 10 min) and a generous per-IP ceiling. Mobile carriers put many
 * people behind one address (CGNAT), so a tight IP limit would lock real users out during an ad burst.
 */
async function loginAllowed(ip: string, account: string) {
  return (await rateLimit(`login:acct:${account}`, 10, 600)) && (await rateLimit(`login:ip:${ip}`, 300, 600));
}

/**
 * Where a new account came from: an explicit code (Mini App start parameter, bot link) wins, else the
 * web first-touch cookie set by the proxy (30 days), else null ("direct").
 */
export async function signupSource(explicit?: string | null) {
  const code = parseSource(explicit);
  if (code) return code;
  return readSourceCookie((await cookies()).get(SOURCE_COOKIE)?.value)?.code ?? null;
}

/** Shared by widget callback and Mini App: rate-limit, upsert user, set cookie, pick next page. */
export async function completeTelegramLogin(
  tg: TelegramUser,
  locale: Locale,
  explicitSource?: string | null,
) {
  const meta = await clientMeta();
  if (!(await loginAllowed(meta.ip, `tg:${tg.id}`))) return { ok: false as const, error: "rate_limited" };
  const source = await signupSource(explicitSource);
  const res = await loginWithTelegram(tg, locale, source);
  if (!res.ok) return res;
  await createSession(res.userId, meta);
  if (res.isNew) track("signup", res.userId, { locale, method: "telegram", ...sourceProps(source) });
  const hasProfile = !!(await getOwnProfile(res.userId));
  const name = encodeURIComponent((tg.first_name ?? "").slice(0, 50));
  return { ok: true as const, next: hasProfile ? `/${locale}/home` : `/${locale}/welcome?name=${name}` };
}

/** Google sign-in: same steps as Telegram (rate limit, account, session, next page). */
export async function completeGoogleLogin(
  g: { sub: string; email: string | null; name: string | null },
  locale: Locale,
) {
  const meta = await clientMeta();
  if (!(await loginAllowed(meta.ip, `g:${g.sub}`))) return { ok: false as const, error: "rate_limited" };
  const source = await signupSource();
  const res = await loginWithGoogle(g.sub, g.email, locale, source);
  if (!res.ok) return res;
  await createSession(res.userId, meta);
  if (res.isNew) track("signup", res.userId, { locale, method: "google", ...sourceProps(source) });
  const hasProfile = !!(await getOwnProfile(res.userId));
  const name = encodeURIComponent((g.name ?? "").slice(0, 50));
  return { ok: true as const, next: hasProfile ? `/${locale}/home` : `/${locale}/welcome?name=${name}` };
}
