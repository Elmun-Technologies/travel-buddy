import type { NextRequest } from "next/server";
import createMiddleware from "next-intl/middleware";
import { routing } from "./i18n/routing";
import {
  FIRST_TOUCH_DAYS,
  nextSourceCookie,
  parseSource,
  SOURCE_COOKIE,
  seoSourceForPath,
} from "./lib/source";

const intl = createMiddleware(routing);

/**
 * Web first touch: ?src=src_… on any page, or arriving on a public page from another site
 * (src_seo_<page>), is remembered for 30 days in a first-party cookie and saved on the account if
 * the person signs up on the web. An earlier touch inside the 30 days is never overwritten.
 */
function incomingSource(req: NextRequest) {
  const explicit = parseSource(req.nextUrl.searchParams.get("src"));
  if (explicit) return explicit;
  if (req.method !== "GET" || req.headers.get("sec-fetch-dest") === "iframe") return null;
  const ref = req.headers.get("referer");
  if (!ref) return null; // typed in or a bookmark: "direct"
  try {
    if (new URL(ref).host === (req.headers.get("x-forwarded-host") ?? req.nextUrl.host)) return null;
  } catch {
    return null;
  }
  return seoSourceForPath(req.nextUrl.pathname);
}

export default function proxy(req: NextRequest) {
  const res = intl(req);
  const value = nextSourceCookie(req.cookies.get(SOURCE_COOKIE)?.value, incomingSource(req));
  if (value)
    res.cookies.set(SOURCE_COOKIE, value, {
      httpOnly: true,
      sameSite: "lax",
      secure: req.nextUrl.protocol === "https:" || (process.env.APP_URL ?? "").startsWith("https://"),
      path: "/",
      maxAge: FIRST_TOUCH_DAYS * 86_400,
    });
  return res;
}

export const config = {
  // Skip API, Next internals and files with an extension (favicon.ico, robots.txt...).
  matcher: "/((?!api|_next|_vercel|.*\\..*).*)",
};
