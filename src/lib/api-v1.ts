import "server-only";
import { createHash } from "node:crypto";
import * as Sentry from "@sentry/nextjs";
import type { z } from "zod";
import { verifyApiToken } from "@/modules/auth/tokens";
import { clientIp } from "./api";
import { rateLimit } from "./rate-limit";
import type { SessionUser } from "./session";

// JSON API for the native app and future partners (/api/v1). Bearer tokens only: no cookies, so
// no CSRF; no CORS headers, so a browser page on another site can't read it (closed by default).
// Every response is { data } or { error: { code, fields? } }; never a stack trace.

const IP_PER_MIN = 300; // generous: mobile carriers put many people behind one address (CGNAT)
const TOKEN_PER_MIN = 120;

const headers = { "cache-control": "no-store", "x-content-type-options": "nosniff" };

export function apiOk(data: unknown, status = 200, extra: Record<string, unknown> = {}) {
  return Response.json({ data, ...extra }, { status, headers });
}

export function apiError(code: string, status: number, fields?: Record<string, string[]>) {
  return Response.json(
    { error: fields ? { code, fields } : { code } },
    {
      status,
      headers: status === 401 ? { ...headers, "www-authenticate": 'Bearer realm="api"' } : headers,
    },
  );
}

/** Zod issues → { field: [message codes] } (the same codes the web forms show). */
export function issueFields(error: z.ZodError) {
  const out: Record<string, string[]> = {};
  for (const i of error.issues) (out[i.path.join(".") || "_"] ??= []).push(i.message);
  return out;
}

export type V1Context = { req: Request; ip: string; user: SessionUser | null; token: string | null };
type Auth = "required" | "optional" | "none";

/**
 * Wraps a v1 handler: per-IP limit, bearer auth (a header that is present but wrong is always 401,
 * never a silent downgrade to anonymous), per-token limit, and a JSON 500 for anything unexpected.
 */
export function v1<C>(
  auth: Auth,
  handler: (ctx: V1Context & { user: SessionUser | null }, route: C) => Promise<Response>,
) {
  return async (req: Request, route: C): Promise<Response> => {
    try {
      const ip = clientIp(req.headers);
      if (!(await rateLimit(`v1:ip:${ip}`, IP_PER_MIN, 60))) return apiError("rate_limited", 429);
      let user: SessionUser | null = null;
      let token: string | null = null;
      const header = auth === "none" ? null : req.headers.get("authorization");
      if (header) {
        token = /^Bearer ([^\s]{1,200})$/i.exec(header)?.[1] ?? null;
        user = token ? await verifyApiToken(token) : null;
        if (!user || !token) return apiError("unauthorized", 401);
        const key = createHash("sha256").update(token).digest("hex").slice(0, 32);
        if (!(await rateLimit(`v1:tok:${key}`, TOKEN_PER_MIN, 60))) return apiError("rate_limited", 429);
      } else if (auth === "required") return apiError("unauthorized", 401);
      return await handler({ req, ip, user, token }, route);
    } catch (e) {
      Sentry.captureException(e);
      return apiError("internal", 500);
    }
  };
}

/** Same as v1("required"), with a non-null user for the handler. */
export function v1Authed<C>(
  handler: (ctx: V1Context & { user: SessionUser }, route: C) => Promise<Response>,
) {
  return v1<C>("required", (ctx, route) => handler(ctx as V1Context & { user: SessionUser }, route));
}

/** A small JSON body, or an error response: wrong type 415, too large 413, not JSON 400. */
export async function readJson(
  req: Request,
  maxBytes: number,
): Promise<{ ok: true; body: unknown } | { ok: false; res: Response }> {
  if (!req.headers.get("content-type")?.startsWith("application/json"))
    return { ok: false, res: apiError("unsupported_media_type", 415) };
  if (Number(req.headers.get("content-length") ?? 0) > maxBytes)
    return { ok: false, res: apiError("too_big", 413) };
  const text = await req.text();
  if (text.length > maxBytes) return { ok: false, res: apiError("too_big", 413) };
  if (!text) return { ok: true, body: {} };
  try {
    return { ok: true, body: JSON.parse(text) };
  } catch {
    return { ok: false, res: apiError("invalid_json", 400) };
  }
}
