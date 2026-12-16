import "server-only";
import { and, eq, or, sql } from "drizzle-orm";
import { blocks, reports, users } from "@/db/schema";
import { type DbOrTx, getDb } from "@/lib/db";

/** Users hidden from `userId` everywhere: blocked by them or blocking them. */
export async function getBlockedIds(userId: string | null): Promise<string[]> {
  if (!userId) return [];
  const rows = await getDb()
    .select({ a: blocks.blockerId, b: blocks.blockedId })
    .from(blocks)
    .where(or(eq(blocks.blockerId, userId), eq(blocks.blockedId, userId)));
  return rows.map((r) => (r.a === userId ? r.b : r.a));
}

export async function isBlockedBetween(a: string, b: string, db: DbOrTx = getDb()) {
  const [row] = await db
    .select({ id: blocks.id })
    .from(blocks)
    .where(
      or(
        and(eq(blocks.blockerId, a), eq(blocks.blockedId, b)),
        and(eq(blocks.blockerId, b), eq(blocks.blockedId, a)),
      ),
    );
  return !!row;
}

export const REPORT_REASONS = ["fake", "dating", "unsafe", "other"] as const;

/** One open report per reporter and target is enough (repeat taps are ignored). */
export async function createReport(
  reporterId: string,
  targetType: "user" | "trip" | "message",
  targetId: string,
  reason: (typeof REPORT_REASONS)[number],
) {
  const db = getDb();
  const [dup] = await db
    .select({ id: reports.id })
    .from(reports)
    .where(
      and(eq(reports.reporterId, reporterId), eq(reports.targetId, targetId), eq(reports.status, "open")),
    );
  if (dup) return;
  await db.transaction(async (tx) => {
    await tx.insert(reports).values({ reporterId, targetType, targetId, reason });
    // Safety reports can't wait for someone to open the panel: every admin gets a Telegram alert.
    if (URGENT.has(reason))
      await tx.execute(sql`
        insert into notifications (user_id, type, payload, channel)
        select id, 'admin_report', jsonb_build_object('text', ${reason}::text, 'kind', ${targetType}::text),
          'telegram'
        from users where role = 'admin' and status = 'active' and deleted_at is null`);
    // Several different people reporting the same trip or message: hide it until an admin decides.
    const [row] = await tx.execute<{ n: number }>(sql`
      select count(distinct reporter_id)::int as n from reports
      where target_id = ${targetId} and target_type = ${targetType} and status = 'open'`);
    if (Number(row?.n ?? 0) < AUTO_HIDE_REPORTS) return;
    if (targetType === "trip")
      await tx.execute(
        sql`update trips set status = 'hidden' where id = ${targetId} and status in ('open', 'full')`,
      );
    if (targetType === "message")
      await tx.execute(
        sql`update messages set hidden_at = now() where id = ${targetId} and hidden_at is null`,
      );
  });
}

/** Reasons that alert admins at once (the rest wait in the queue). */
const URGENT = new Set<string>(["unsafe", "dating"]);
/** Distinct open reporters after which a trip or message is hidden pending review (users are not). */
export const AUTO_HIDE_REPORTS = 3;

/** False when there is no such person to block (unknown id). */
export async function block(blockerId: string, blockedId: string) {
  if (blockerId === blockedId) return false;
  const db = getDb();
  const [target] = await db.select({ id: users.id }).from(users).where(eq(users.id, blockedId));
  if (!target) return false;
  await db.insert(blocks).values({ blockerId, blockedId }).onConflictDoNothing();
  return true;
}

export async function unblock(blockerId: string, blockedId: string) {
  await getDb()
    .delete(blocks)
    .where(and(eq(blocks.blockerId, blockerId), eq(blocks.blockedId, blockedId)));
}
