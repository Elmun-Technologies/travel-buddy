import "server-only";
import { and, desc, eq, gte, inArray, isNotNull, isNull, lt, lte, ne, sql } from "drizzle-orm";
import { agencies, agencyLicences, agencyMembers, trips } from "@/db/schema";
import { todayISO } from "@/lib/catalog";
import { type DbOrTx, getDb } from "@/lib/db";
import { looksLikeUmrah, UMRAH_COUNTRY } from "@/lib/umrah";
import { notify, type NotificationType } from "@/modules/notifications/service";

// Umrah licence gate. Uzbek law (Spot.uz, 04.11.2026): umrah tours may be sold only by agencies holding
// a separate licence from the Committee on Religious Affairs. The agency sends the licence (number,
// issuer, valid-until, a photo); an admin checks it; only then can it publish umrah tours. When the
// licence runs out the worker hides those tours and tells the agency; a renewed licence shows them again.

export type LicenceKind = "umrah";
export const EXPIRY_WARN_DAYS = 14;

export type LicenceInput = { number: string; issuer: string; validUntil: string };

export type ValidLicence = { id: string; number: string; issuer: string; validUntil: string };

/** The agency's approved licence that is valid today (the one lasting longest), or null. */
export async function validLicence(
  db: DbOrTx,
  agencyId: string,
  kind: LicenceKind = "umrah",
  today = todayISO(),
): Promise<ValidLicence | null> {
  const [l] = await db
    .select({
      id: agencyLicences.id,
      number: agencyLicences.number,
      issuer: agencyLicences.issuer,
      validUntil: agencyLicences.validUntil,
    })
    .from(agencyLicences)
    .where(
      and(
        eq(agencyLicences.agencyId, agencyId),
        eq(agencyLicences.kind, kind),
        eq(agencyLicences.status, "approved"),
        gte(agencyLicences.validUntil, today),
      ),
    )
    .orderBy(desc(agencyLicences.validUntil))
    .limit(1);
  return l ?? null;
}

/** agency id → its valid umrah licence (for lists and tour pages). */
export async function validLicences(agencyIds: string[], today = todayISO()) {
  if (!agencyIds.length) return new Map<string, ValidLicence>();
  const rows = await getDb()
    .select({
      agencyId: agencyLicences.agencyId,
      id: agencyLicences.id,
      number: agencyLicences.number,
      issuer: agencyLicences.issuer,
      validUntil: agencyLicences.validUntil,
    })
    .from(agencyLicences)
    .where(
      and(
        inArray(agencyLicences.agencyId, agencyIds),
        eq(agencyLicences.kind, "umrah"),
        eq(agencyLicences.status, "approved"),
        gte(agencyLicences.validUntil, today),
      ),
    )
    .orderBy(agencyLicences.validUntil);
  // ordered by date: the longest-valid one wins
  return new Map(rows.map(({ agencyId, ...l }) => [agencyId, l]));
}

/**
 * Is this tour an umrah tour? Ticked by the agency, or recognised from the place and words
 * (Makkah/Madinah, "umra", "haj"…) so leaving the box empty doesn't dodge the licence rule.
 */
export const isUmrahTour = (t: {
  umrah?: boolean;
  destinationCountry: string;
  destinationCity: string | null;
  title: string;
  description: string | null;
}) => !!t.umrah || looksLikeUmrah(t);

export type UmrahCheck = { ok: true } | { ok: false; error: "umrah_country" | "umrah_licence_required" };

/** May this agency publish (or reopen) an umrah tour to this country now? */
export async function checkUmrahAllowed(db: DbOrTx, agencyId: string, country: string): Promise<UmrahCheck> {
  if (country !== UMRAH_COUNTRY) return { ok: false, error: "umrah_country" };
  return (await validLicence(db, agencyId)) ? { ok: true } : { ok: false, error: "umrah_licence_required" };
}

// ---------- agency side ----------

/** What the agency cabinet shows: the valid licence and the latest request still waiting or refused. */
export async function myLicences(agencyId: string) {
  const rows = await getDb()
    .select({
      id: agencyLicences.id,
      number: agencyLicences.number,
      issuer: agencyLicences.issuer,
      validUntil: agencyLicences.validUntil,
      status: agencyLicences.status,
      note: agencyLicences.note,
      createdAt: agencyLicences.createdAt,
    })
    .from(agencyLicences)
    .where(and(eq(agencyLicences.agencyId, agencyId), eq(agencyLicences.kind, "umrah")))
    .orderBy(desc(agencyLicences.createdAt))
    .limit(10);
  const today = todayISO();
  return {
    valid: rows.find((r) => r.status === "approved" && r.validUntil >= today) ?? null,
    latest: rows[0] ?? null,
  };
}

/**
 * The agency owner sends the licence for checking. A request still waiting is replaced (its photo
 * goes). Returns the storage keys to delete.
 */
export async function submitLicence(agencyId: string, input: LicenceInput, documentKey: string) {
  return getDb().transaction(async (tx) => {
    const old = await tx
      .delete(agencyLicences)
      .where(
        and(
          eq(agencyLicences.agencyId, agencyId),
          eq(agencyLicences.kind, "umrah"),
          eq(agencyLicences.status, "pending"),
        ),
      )
      .returning({ key: agencyLicences.documentKey });
    const [l] = await tx
      .insert(agencyLicences)
      .values({ agencyId, kind: "umrah", ...input, documentKey, status: "pending" })
      .returning({ id: agencyLicences.id });
    return { id: l.id, stale: old.flatMap((o) => (o.key ? [o.key] : [])) };
  });
}

// ---------- admin side ----------

export async function listLicencesForAdmin(agencyIds: string[]) {
  if (!agencyIds.length) return new Map<string, (typeof agencyLicences.$inferSelect)[]>();
  const rows = await getDb()
    .select()
    .from(agencyLicences)
    .where(inArray(agencyLicences.agencyId, agencyIds))
    .orderBy(desc(agencyLicences.createdAt));
  const map = new Map<string, (typeof agencyLicences.$inferSelect)[]>();
  for (const r of rows) map.set(r.agencyId, [...(map.get(r.agencyId) ?? []), r]);
  return map;
}

/** Storage key of a licence photo (admin route only). */
export async function licenceDocKey(id: string) {
  const [l] = await getDb()
    .select({ key: agencyLicences.documentKey })
    .from(agencyLicences)
    .where(eq(agencyLicences.id, id));
  return l?.key ?? null;
}

async function notifyStaff(
  tx: DbOrTx,
  agencyId: string,
  type: NotificationType,
  payload: Record<string, string>,
) {
  const staff = await tx
    .select({ id: agencyMembers.userId })
    .from(agencyMembers)
    .where(eq(agencyMembers.agencyId, agencyId));
  for (const s of staff) await notify(tx, s.id, type, payload);
}

/** Hide the agency's live umrah tours (licence gone). Returns how many. */
export async function holdUmrahTours(tx: DbOrTx, agencyId: string) {
  const r = await tx
    .update(trips)
    .set({ status: "hidden", hiddenByLicenceAt: new Date() })
    .where(
      and(eq(trips.agencyId, agencyId), eq(trips.isUmrah, true), inArray(trips.status, ["open", "full"])),
    )
    .returning({ id: trips.id });
  return r.length;
}

/** Show again the umrah tours hidden for a missing licence (not past ones, not a suspended agency's). */
async function releaseUmrahTours(tx: DbOrTx, agencyId: string, today = todayISO()) {
  const [a] = await tx.select({ status: agencies.status }).from(agencies).where(eq(agencies.id, agencyId));
  if (a?.status !== "verified") return 0;
  const r = await tx
    .update(trips)
    .set({
      status: sql`case when coalesce((select o.seats_available from tour_offers o where o.trip_id = ${trips.id}), 1) <= 0
        then 'full'::trip_status else 'open'::trip_status end`,
      hiddenByLicenceAt: null,
    })
    .where(
      and(
        eq(trips.agencyId, agencyId),
        eq(trips.status, "hidden"),
        isNotNull(trips.hiddenByLicenceAt),
        gte(trips.endDate, today),
      ),
    )
    .returning({ id: trips.id });
  return r.length;
}

export type LicenceDecision = "approve" | "reject" | "revoke";

/**
 * Admin decision, inside the admin op's transaction (audited there). approve: a pending, unexpired
 * licence; held tours come back. reject: a pending one. revoke: an approved one — its umrah tours are
 * hidden at once unless another valid licence remains. The agency is told every time.
 */
export async function decideLicence(
  tx: DbOrTx,
  adminId: string,
  id: string,
  decision: LicenceDecision,
  note: string | null,
  today = todayISO(),
) {
  const [l] = await tx.select().from(agencyLicences).where(eq(agencyLicences.id, id)).for("update");
  if (!l) return false;
  const reviewed = { reviewedBy: adminId, reviewedAt: new Date(), note };
  if (decision === "approve") {
    if (l.status !== "pending" || l.validUntil < today) return false;
    await tx
      .update(agencyLicences)
      .set({ ...reviewed, status: "approved" })
      .where(eq(agencyLicences.id, id));
    await releaseUmrahTours(tx, l.agencyId, today);
    await notifyStaff(tx, l.agencyId, "licence_approved", { text: l.number, n: l.validUntil });
    return true;
  }
  if (decision === "reject") {
    if (l.status !== "pending") return false;
    await tx
      .update(agencyLicences)
      .set({ ...reviewed, status: "rejected" })
      .where(eq(agencyLicences.id, id));
    await notifyStaff(tx, l.agencyId, "licence_rejected", { text: l.number });
    return true;
  }
  if (l.status !== "approved") return false;
  await tx
    .update(agencyLicences)
    .set({ ...reviewed, status: "rejected" })
    .where(eq(agencyLicences.id, id));
  if (!(await validLicence(tx, l.agencyId, "umrah", today))) await holdUmrahTours(tx, l.agencyId);
  await notifyStaff(tx, l.agencyId, "licence_rejected", { text: l.number });
  return true;
}

// ---------- worker ----------

/**
 * Hourly (worker). (1) Licences ending within 14 days: the agency is reminded once. (2) Licences that
 * ran out: the agency's umrah tours are hidden (unless another valid licence covers them) and it is
 * told once. (3) Safety net: any live umrah tour whose agency has no valid licence is hidden.
 * (4) Tours published before the umrah flag existed are recognised by their words and flagged.
 */
export async function enforceUmrahLicences(db: DbOrTx, today = todayISO()) {
  const warnBy = new Date(Date.parse(`${today}T00:00:00Z`) + EXPIRY_WARN_DAYS * 86_400_000)
    .toISOString()
    .slice(0, 10);
  let warned = 0;
  let expired = 0;
  let hidden = 0;

  // (4) older SA tours: flag the pilgrimages so the rule below applies to them too
  const sa = await db
    .select({
      id: trips.id,
      destinationCountry: trips.destinationCountry,
      destinationCity: trips.destinationCity,
      title: trips.title,
      description: trips.description,
    })
    .from(trips)
    .where(
      and(
        eq(trips.kind, "agency"),
        eq(trips.destinationCountry, UMRAH_COUNTRY),
        eq(trips.isUmrah, false),
        inArray(trips.status, ["open", "full"]),
      ),
    );
  const flag = sa.filter((t) => looksLikeUmrah(t)).map((t) => t.id);
  if (flag.length) await db.update(trips).set({ isUmrah: true }).where(inArray(trips.id, flag));

  // (1) reminders
  const soon = await db
    .select()
    .from(agencyLicences)
    .where(
      and(
        eq(agencyLicences.status, "approved"),
        isNull(agencyLicences.expiryWarnedAt),
        gte(agencyLicences.validUntil, today),
        lte(agencyLicences.validUntil, warnBy),
      ),
    );
  for (const l of soon) {
    await db.transaction(async (tx) => {
      await tx.update(agencyLicences).set({ expiryWarnedAt: new Date() }).where(eq(agencyLicences.id, l.id));
      // a renewal already approved: nothing to warn about
      const longer = await tx
        .select({ id: agencyLicences.id })
        .from(agencyLicences)
        .where(
          and(
            eq(agencyLicences.agencyId, l.agencyId),
            eq(agencyLicences.status, "approved"),
            ne(agencyLicences.id, l.id),
            sql`${agencyLicences.validUntil} > ${l.validUntil}`,
          ),
        );
      if (!longer.length)
        await notifyStaff(tx, l.agencyId, "licence_expiring", { text: l.number, n: l.validUntil });
    });
    warned++;
  }

  // (2) expired
  const gone = await db
    .select()
    .from(agencyLicences)
    .where(
      and(
        eq(agencyLicences.status, "approved"),
        isNull(agencyLicences.expiredAt),
        lt(agencyLicences.validUntil, today),
      ),
    );
  for (const l of gone) {
    await db.transaction(async (tx) => {
      await tx.update(agencyLicences).set({ expiredAt: new Date() }).where(eq(agencyLicences.id, l.id));
      if (await validLicence(tx, l.agencyId, "umrah", today)) return; // renewed in time
      hidden += await holdUmrahTours(tx, l.agencyId);
      await notifyStaff(tx, l.agencyId, "licence_expired", { text: l.number, n: l.validUntil });
    });
    expired++;
  }

  // (3) safety net: live umrah tours of agencies without a valid licence
  const live = await db
    .selectDistinct({ agencyId: trips.agencyId })
    .from(trips)
    .where(and(eq(trips.isUmrah, true), inArray(trips.status, ["open", "full"]), isNotNull(trips.agencyId)));
  for (const { agencyId } of live) {
    if (!agencyId || (await validLicence(db, agencyId, "umrah", today))) continue;
    hidden += await holdUmrahTours(db, agencyId);
  }
  return { warned, expired, hidden, flagged: flag.length };
}
