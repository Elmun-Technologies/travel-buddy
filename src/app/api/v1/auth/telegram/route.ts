import { z } from "zod";
import { routing } from "@/i18n/routing";
import { apiError, apiOk, issueFields, readJson, v1 } from "@/lib/api-v1";
import { track } from "@/lib/track";
import { loginAllowed } from "@/modules/auth/limits";
import { botToken } from "@/modules/auth/login";
import { loginWithTelegram } from "@/modules/auth/service";
import { verifyLoginWidget, verifyWebAppInitData } from "@/modules/auth/telegram";
import { issueApiToken, API_TOKEN_TTL_DAYS } from "@/modules/auth/tokens";
import { getOwnProfile } from "@/modules/profiles/service";

const widgetValue = z.union([z.string().max(512), z.number()]).transform(String);
const body = z
  .object({
    // Telegram.WebApp.initData (Mini App) or the Login Widget's signed fields (id, auth_date, hash...).
    initData: z.string().min(1).max(4096).optional(),
    widget: z.record(z.string().max(32), widgetValue).optional(),
    client: z
      .string()
      .regex(/^[a-z0-9._-]{1,40}$/)
      .optional(), // "ios", "android", "expo-dev"
    locale: z.enum(routing.locales).optional(),
  })
  .refine((b) => !!b.initData !== !!b.widget, { message: "one_of_initData_widget", path: ["initData"] });

// Token login for the app: proof of a Telegram identity in, a 30-day bearer token out.
// Nothing else signs in here (no passwords); rate limits are shared with the web login.
export const POST = v1<unknown>("none", async ({ req, ip }) => {
  const raw = await readJson(req, 8_192);
  if (!raw.ok) return raw.res;
  const parsed = body.safeParse(raw.body);
  if (!parsed.success) return apiError("invalid", 422, issueFields(parsed.error));
  const b = parsed.data;
  const bot = botToken();
  if (!bot) return apiError("unavailable", 503);
  const tg = b.initData
    ? verifyWebAppInitData(b.initData, bot)
    : verifyLoginWidget(new URLSearchParams(b.widget), bot);
  if (!tg) return apiError("invalid_telegram_signature", 401);
  if (!(await loginAllowed(ip, `tg:${tg.id}`))) return apiError("rate_limited", 429);
  const lang = b.locale ?? routing.locales.find((l) => l === tg.language_code?.slice(0, 2));
  const res = await loginWithTelegram(tg, lang ?? routing.defaultLocale);
  if (!res.ok) return apiError("suspended", 403);
  const { token, expiresAt } = await issueApiToken(res.userId, {
    client: b.client,
    ip,
    userAgent: req.headers.get("user-agent"),
  });
  if (res.isNew) track("signup", res.userId, { locale: lang ?? routing.defaultLocale, source: "app" });
  return apiOk(
    {
      token,
      tokenType: "Bearer",
      expiresAt: expiresAt.toISOString(),
      expiresInDays: API_TOKEN_TTL_DAYS,
      user: { id: res.userId, isNew: res.isNew, hasProfile: !!(await getOwnProfile(res.userId)) },
    },
    201,
  );
});
