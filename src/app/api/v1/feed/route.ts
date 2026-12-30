import { z } from "zod";
import { apiError, apiOk, v1 } from "@/lib/api-v1";
import { tripCardDto } from "@/lib/api-v1-dto";
import { decodeFeedCursor, encodeFeedCursor, feedFilterSchema } from "@/modules/trips/schema";
import { listFeedAfter, personalFeedFilter } from "@/modules/trips/service";

const limitSchema = z.coerce.number().int().min(1).max(50).default(20);

// Trips feed: the web feed's filters and rules (public, open, not started, blocked owners hidden,
// personal defaults when signed in without filters), in keyset pages.
export const GET = v1<unknown>("optional", async ({ req, user }) => {
  const q = Object.fromEntries(new URL(req.url).searchParams);
  const limit = limitSchema.safeParse(q.limit ?? undefined);
  if (!limit.success) return apiError("invalid", 400, { limit: ["invalid"] });
  const cursor = q.cursor ? decodeFeedCursor(q.cursor) : null;
  if (q.cursor && !cursor) return apiError("invalid_cursor", 400);
  const { filter, auto } = await personalFeedFilter(user?.id ?? null, feedFilterSchema.parse(q));
  const { items, nextCursor } = await listFeedAfter(user?.id ?? null, filter, cursor, limit.data);
  return apiOk(items.map(tripCardDto), 200, {
    nextCursor: nextCursor ? encodeFeedCursor(nextCursor) : null,
    personalized: auto,
  });
});
