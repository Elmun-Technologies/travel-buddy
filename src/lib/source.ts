import { z } from "zod";

// Where a person first came from ("source code"), carried by every bot / Mini App link and kept on
// the account at sign-up. Format: src_<channel>_<name>:
//   src_ig_<video>  Instagram captions/bio (marketing builds these by hand)
//   src_seo_<page>  public web pages (landing, destinations, visa, price…)
//   src_web_<place> buttons inside the web app
//   src_tg_<place>  Telegram itself (bot posts in trip groups, channel)
//   src_ref_<what>  people sharing with people (trip share links)
// Pure and isomorphic: used by the proxy, route handlers, the worker and client code.

export const SOURCE_RE = /^src_(ig|seo|web|tg|ref)_[a-z0-9_]{1,40}$/;
export const SOURCE_CHANNELS = ["ig", "seo", "web", "tg", "ref"] as const;
export type SourceChannel = (typeof SOURCE_CHANNELS)[number];

export const sourceSchema = z.string().regex(SOURCE_RE);

/** A valid source code, or null. Anything else (wrong shape, too long, not a string) is dropped. */
export function parseSource(raw: unknown): string | null {
  if (typeof raw !== "string" || raw.length > 60) return null;
  const r = sourceSchema.safeParse(raw);
  return r.success ? r.data : null;
}

/** "src_ig_0208a" → "ig". */
export function sourceChannel(code: string): SourceChannel | null {
  return parseSource(code) ? (code.split("_")[1] as SourceChannel) : null;
}

/** Build a code from a channel and a free-form place ("Trip page" → src_web_trip_page). */
export function sourceCode(channel: SourceChannel, place: string): string {
  const name =
    place
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, "_")
      .replace(/^_+|_+$/g, "")
      .slice(0, 40)
      .replace(/_+$/, "") || "unknown";
  return `src_${channel}_${name}`;
}

/** PostHog properties for a source (or "direct" when there is none). */
export const sourceProps = (code: string | null) => ({
  source: code ?? "direct",
  source_channel: (code && sourceChannel(code)) ?? "direct",
});

// ---------- web first touch (cookie) ----------

export const SOURCE_COOKIE = "tb_src";
export const FIRST_TOUCH_DAYS = 30;
const DAY = 86_400_000;

/** Cookie value: "<code>.<unix seconds of the first touch>". */
export const formatSourceCookie = (code: string, at: Date) => `${code}.${Math.floor(at.getTime() / 1000)}`;

/** A cookie value still inside its 30-day first-touch window, or null. */
export function readSourceCookie(value: string | undefined | null, now = new Date()) {
  const m = /^(src_[a-z0-9_]{1,60})\.(\d{9,11})$/.exec(value ?? "");
  const code = parseSource(m?.[1]);
  if (!m || !code) return null;
  const at = new Date(Number(m[2]) * 1000);
  const age = now.getTime() - at.getTime();
  if (age < -DAY || age > FIRST_TOUCH_DAYS * DAY) return null; // expired or from the future
  return { code, at };
}

/**
 * First-touch rule: a valid touch from the last 30 days wins over a newer one; after 30 days (or if
 * the stored value is broken) the new touch replaces it. Returns the cookie value to set, or null to
 * leave the cookie as it is.
 */
export function nextSourceCookie(
  current: string | undefined | null,
  incoming: string | null,
  now = new Date(),
) {
  const code = parseSource(incoming);
  if (!code || readSourceCookie(current, now)) return null;
  return formatSourceCookie(code, now);
}

/**
 * Source implied by landing on a public page from another site (search, Instagram in-app browser…):
 * /uz/destinations/ge → src_seo_destinations. Only public pages count; null for anything else.
 */
const SEO_PAGES = new Set(["", "destinations", "visa", "price", "t", "s", "inbound", "safety", "support"]);
export function seoSourceForPath(pathname: string): string | null {
  const m = /^\/(?:uz|ru|en)(?:\/([a-z0-9-]*))?/.exec(pathname);
  if (!m) return null;
  const page = m[1] ?? "";
  if (!SEO_PAGES.has(page)) return null;
  return sourceCode("seo", page === "" ? "landing" : page === "t" ? "trip" : page === "s" ? "story" : page);
}

// ---------- Telegram deep links ----------

/** t.me link that opens the bot chat with /start <source>. */
export function botStartLink(bot: string, source: string | null) {
  const code = parseSource(source);
  return code ? `https://t.me/${bot}?start=${code}` : `https://t.me/${bot}`;
}

/**
 * Mini App start parameter (max 64 chars, [A-Za-z0-9_-]): "trip_<code>-src_…", "trip_<code>" or "src_…".
 */
export function startParam(p: { trip?: string | null; source?: string | null }) {
  const trip = p.trip && /^[0-9A-Z]{6,8}$/.test(p.trip) ? `trip_${p.trip}` : "";
  const src = parseSource(p.source) ?? "";
  return [trip, src].filter(Boolean).join("-");
}

/** t.me link that opens the Mini App (BotFather "Main Mini App") with a start parameter. */
export function miniAppLink(bot: string, p: { trip?: string | null; source?: string | null }) {
  const sp = startParam(p);
  return sp ? `https://t.me/${bot}?startapp=${sp}` : `https://t.me/${bot}?startapp`;
}

/** Inverse of startParam: what the Mini App was opened with. Anything unknown is ignored. */
export function parseStartParam(raw: string | null | undefined): {
  trip: string | null;
  source: string | null;
} {
  const s = (raw ?? "").slice(0, 64);
  const m = /^(?:trip_([0-9A-Z]{6,8})(?:-(src_[a-z0-9_]+))?|(src_[a-z0-9_]+))$/.exec(s);
  if (!m) return { trip: null, source: null };
  return { trip: m[1] ?? null, source: parseSource(m[2] ?? m[3]) };
}
