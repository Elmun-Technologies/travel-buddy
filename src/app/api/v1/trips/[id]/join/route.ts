import { z } from "zod";
import { apiError, apiOk, issueFields, readJson, v1Authed } from "@/lib/api-v1";
import { rateLimit } from "@/lib/rate-limit";
import { track } from "@/lib/track";
import { requestJoin } from "@/modules/groups/service";
import { getTripView } from "@/modules/trips/service";

const body = z.object({ message: z.string().trim().max(500).optional() });

// "Men ham boraman!": the same request as the web button (same rules, same per-person limit).
export const POST = v1Authed<RouteContext<"/api/v1/trips/[id]/join">>(async ({ req, user }, { params }) => {
  const id = z.uuid().safeParse((await params).id);
  // A trip this person can't see (hidden, blocked) is "not found", never a hint that it exists.
  if (!id.success || !(await getTripView(id.data, user.id))) return apiError("not_found", 404);
  const raw = await readJson(req, 2_048);
  if (!raw.ok) return raw.res;
  const parsed = body.safeParse(raw.body);
  if (!parsed.success) return apiError("invalid", 422, issueFields(parsed.error));
  if (!(await rateLimit(`join:user:${user.id}`, 30, 3600))) return apiError("rate_limited", 429);
  const res = await requestJoin(user.id, id.data, parsed.data.message || null);
  if (!res.ok) return apiError(res.error, res.error === "not_found" ? 404 : 409);
  track("join_requested", user.id, { client: "api" });
  return apiOk({ status: "requested" }, 201);
});
