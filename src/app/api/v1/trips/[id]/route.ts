import { z } from "zod";
import { apiError, apiOk, v1 } from "@/lib/api-v1";
import { tripDetailDto } from "@/lib/api-v1-dto";
import { getJoinState } from "@/modules/groups/service";
import { getTripView } from "@/modules/trips/service";

// One trip, seen exactly as the web page sees it: hidden/draft trips only for their owner, nothing
// from (or for) someone on either side of a block. Signed in: membership and why joining is refused.
export const GET = v1<RouteContext<"/api/v1/trips/[id]">>("optional", async ({ user }, { params }) => {
  const id = z.uuid().safeParse((await params).id);
  const trip = id.success ? await getTripView(id.data, user?.id ?? null) : null;
  if (!trip) return apiError("not_found", 404);
  const viewer = user ? await getJoinState(user.id, trip) : null;
  return apiOk(tripDetailDto(trip, viewer));
});
