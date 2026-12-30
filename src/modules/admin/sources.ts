import "server-only";
import { count, gte, sql } from "drizzle-orm";
import { travelerProfiles, users } from "@/db/schema";
import { getDb } from "@/lib/db";
import { sourceChannel } from "@/lib/source";

export const SOURCE_WINDOWS = [7, 30] as const;
export type SourceWindow = (typeof SOURCE_WINDOWS)[number];

export type SourceRow = {
  source: string; // "direct" when the account has no first-touch source
  channel: string;
  signups: number;
  profiles: number; // of those sign-ups, how many finished their profile
};

/**
 * Sign-up funnel by first-touch source for accounts created in the last `days` days: sign-ups and
 * completed profiles (cohort: a profile counts for the window its account was created in).
 * Deleted accounts still count, so numbers do not shrink when someone leaves.
 */
export async function signupsBySource(days: SourceWindow, now = new Date()): Promise<SourceRow[]> {
  const since = new Date(now.getTime() - days * 86_400_000);
  const source = sql<string>`coalesce(${users.firstSource}, 'direct')`;
  const rows = await getDb()
    .select({ source, signups: count(users.id), profiles: count(travelerProfiles.id) })
    .from(users)
    .leftJoin(travelerProfiles, sql`${travelerProfiles.userId} = ${users.id}`)
    .where(gte(users.createdAt, since))
    .groupBy(source)
    .orderBy(sql`count(${users.id}) desc`, source)
    .limit(200);
  return rows.map((r) => ({ ...r, channel: sourceChannel(r.source) ?? "direct" }));
}
