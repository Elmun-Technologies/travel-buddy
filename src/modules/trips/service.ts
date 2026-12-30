import "server-only";
import {
  and,
  arrayOverlaps,
  asc,
  count,
  desc,
  eq,
  gte,
  inArray,
  isNull,
  lt,
  lte,
  ne,
  notInArray,
  or,
  sql,
} from "drizzle-orm";
import { travelIntents, trips } from "@/db/schema";
import { BAND_MAX, COUNTRIES, type Country, todayISO } from "@/lib/catalog";
import { looksLikeUmrah } from "@/lib/umrah";
import { type DbOrTx, getDb } from "@/lib/db";
import { createTripConversation } from "@/modules/chat/service";
import { seatsTaken } from "@/modules/agencies/service";
import { visaFreeCountries } from "@/modules/destinations/service";
import {
  addOrganizer,
  approvedCount,
  approvedMemberIds,
  countApproved,
  getMemberships,
} from "@/modules/groups/service";
import { notify } from "@/modules/notifications/service";
import { queueGroupPost, shareLink } from "@/modules/telegram-group/service";
import { getBlockedIds } from "@/modules/moderation/service";
import { getDisplayNames, getJoinProfile, getOwnProfile } from "@/modules/profiles/service";
import { getUserState } from "@/modules/users/service";
import type { FeedFilter, IntentInput, TripInput } from "./schema";

const PAGE_SIZE = 20;

const cardFields = {
  id: trips.id,
  kind: trips.kind,
  title: trips.title,
  destinationCountry: trips.destinationCountry,
  destinationCity: trips.destinationCity,
  startDate: trips.startDate,
  endDate: trips.endDate,
  budgetMin: trips.budgetMin,
  budgetMax: trips.budgetMax,
  currency: trips.currency,
  travelStyles: trips.travelStyles,
  groupSizeMax: trips.groupSizeMax,
  womenOnly: trips.womenOnly,
  status: trips.status,
  ownerUserId: trips.ownerUserId,
  isTest: trips.isTest,
  publicCode: trips.publicCode,
  datePrecision: trips.datePrecision,
  dateFlexDays: trips.dateFlexDays,
  ageMin: trips.ageMin,
  ageMax: trips.ageMax,
};

async function withCounts<T extends { id: string; ownerUserId: string | null; kind?: string }>(rows: T[]) {
  const [counts, names, taken] = await Promise.all([
    countApproved(rows.map((r) => r.id)),
    getDisplayNames(rows.flatMap((r) => (r.ownerUserId ? [r.ownerUserId] : []))),
    // agency tours fill by booked seats, not by group members
    seatsTaken(rows.filter((r) => r.kind === "agency").map((r) => r.id)),
  ]);
  return rows.map((r) => ({
    ...r,
    approvedCount: r.kind === "agency" ? (taken.get(r.id) ?? 0) : (counts.get(r.id) ?? 0),
    ownerName: r.ownerUserId ? (names.get(r.ownerUserId) ?? null) : null,
  }));
}

export type CreateTripResult =
  | { ok: true; id: string; code: string }
  | {
      ok: false;
      error: "phone_required" | "profile_required" | "women_only_creator" | "umrah_agency_only";
    };

export async function createTrip(
  userId: string,
  input: TripInput,
  clubId?: string,
): Promise<CreateTripResult> {
  // Umrah/hajj: by law only licensed agencies organise them — the traveler is pointed to their tours.
  if (looksLikeUmrah(input)) return { ok: false, error: "umrah_agency_only" };
  const db = getDb();
  const [state, profile] = await Promise.all([getUserState(db, userId), getJoinProfile(userId)]);
  if (!profile) return { ok: false, error: "profile_required" };
  if (!state?.phoneVerified) return { ok: false, error: "phone_required" };
  if (input.womenOnly && profile.gender !== "female") return { ok: false, error: "women_only_creator" };
  const t = await db.transaction(async (tx) => {
    const [row] = await tx
      .insert(trips)
      .values({
        ...input,
        kind: "independent",
        clubId: clubId ?? null,
        ownerUserId: userId,
        status: "open",
        isTest: isTestEnv(),
        publicCode: newPublicCode(),
      })
      .returning({ id: trips.id, publicCode: trips.publicCode });
    await addOrganizer(tx, row.id, userId);
    await createTripConversation(tx, row.id, userId);
    return row;
  });
  return { ok: true, id: t.id, code: t.publicCode! };
}

// 7 chars from 31 unambiguous symbols ≈ 2.7e10 codes: collisions are negligible at our scale
// (the unique index would reject one; the user just retries).
const CODE_ALPHABET = "23456789ABCDEFGHJKMNPQRSTUVWXYZ";
export function newPublicCode() {
  const bytes = crypto.getRandomValues(new Uint8Array(7));
  return Array.from(bytes, (b) => CODE_ALPHABET[b % CODE_ALPHABET.length]).join("");
}

export async function getTripIdByCode(code: string) {
  if (!/^[0-9A-Z]{6,8}$/.test(code)) return null;
  const [t] = await getDb().select({ id: trips.id }).from(trips).where(eq(trips.publicCode, code));
  return t?.id ?? null;
}

const isTestEnv = () => process.env.APP_ENV !== "production";

/** The feed's filters as SQL: public, open/full, not started, not owned by someone the viewer blocked (or was blocked by). */
async function feedWhere(viewerId: string | null, f: FeedFilter) {
  const blocked = await getBlockedIds(viewerId);
  const conds = [
    inArray(trips.status, ["open", "full"]),
    eq(trips.visibility, "public"),
    gte(trips.startDate, todayISO()),
  ];
  if (f.country?.length) conds.push(inArray(trips.destinationCountry, f.country));
  if (f.date)
    conds.push(
      sql`${trips.startDate} - ${trips.dateFlexDays} <= ${f.date}::date`,
      sql`${trips.endDate} + ${trips.dateFlexDays} >= ${f.date}::date`,
    );
  if (f.month) {
    const [y, m] = f.month.split("-").map(Number);
    const next = m === 12 ? `${y + 1}-01-01` : `${y}-${String(m + 1).padStart(2, "0")}-01`;
    conds.push(gte(trips.startDate, `${f.month}-01`), lt(trips.startDate, next));
  }
  // ponytail: budget filter ignores currency; add FX conversion when non-USD trips are common.
  if (f.budget) conds.push(or(isNull(trips.budgetMin), lte(trips.budgetMin, f.budget * 100))!);
  if (f.style?.length) conds.push(arrayOverlaps(trips.travelStyles, f.style));
  if (f.visa === "free")
    conds.push(inArray(trips.destinationCountry, [...(await visaFreeCountries()), "__none__"]));
  if (blocked.length) conds.push(or(isNull(trips.ownerUserId), notInArray(trips.ownerUserId, blocked))!);
  return and(...conds);
}

// Soonest first, newest listing first on the same day; the id makes the order total (stable pages).
const feedOrder = [asc(trips.startDate), desc(trips.createdAt), asc(trips.id)];

export async function listFeed(viewerId: string | null, f: FeedFilter) {
  const where = await feedWhere(viewerId, f);
  const [rows, [{ total }]] = await Promise.all([
    getDb()
      .select(cardFields)
      .from(trips)
      .where(where)
      .orderBy(...feedOrder)
      .limit(PAGE_SIZE + 1)
      .offset((f.page - 1) * PAGE_SIZE),
    getDb().select({ total: count() }).from(trips).where(where),
  ]);
  return { items: await withCounts(rows.slice(0, PAGE_SIZE)), hasMore: rows.length > PAGE_SIZE, total };
}

/** Position after the last trip of a page: its start date, exact creation time (µs) and id. */
export type FeedCursor = { s: string; c: string; i: string };

/**
 * The same feed in keyset pages (the app's endless scroll): rows added or removed between two
 * calls neither repeat nor go missing the way offset pages do. `f.page` is ignored.
 */
export async function listFeedAfter(
  viewerId: string | null,
  f: FeedFilter,
  after: FeedCursor | null,
  limit = PAGE_SIZE,
) {
  const where = await feedWhere(viewerId, f);
  const key = after
    ? or(
        sql`${trips.startDate} > ${after.s}::date`,
        and(sql`${trips.startDate} = ${after.s}::date`, sql`${trips.createdAt} < ${after.c}::timestamptz`),
        and(
          sql`${trips.startDate} = ${after.s}::date`,
          sql`${trips.createdAt} = ${after.c}::timestamptz`,
          sql`${trips.id} > ${after.i}::uuid`,
        ),
      )
    : undefined;
  const rows = await getDb()
    .select({
      ...cardFields,
      // Full microsecond precision: a JS Date would round it and break the "=" step above.
      createdKey: sql<string>`to_char(${trips.createdAt} at time zone 'UTC', 'YYYY-MM-DD"T"HH24:MI:SS.US"Z"')`,
    })
    .from(trips)
    .where(key ? and(where, key) : where)
    .orderBy(...feedOrder)
    .limit(limit + 1);
  const page = rows.slice(0, limit);
  const last = page.at(-1);
  const nextCursor: FeedCursor | null =
    rows.length > limit && last ? { s: last.startDate, c: last.createdKey, i: last.id } : null;
  const items = await withCounts(page.map(({ createdKey, ...card }) => (void createdKey, card)));
  return { items, nextCursor };
}

/**
 * With no filter chosen, a signed-in traveller sees trips that fit their onboarding answers (dream
 * destinations, budget band). Any explicit filter, or `all`, turns this off. Web feed and app feed alike.
 */
export async function personalFeedFilter(viewerId: string | null, filter: FeedFilter) {
  const explicit = !!(
    filter.all ||
    filter.country ||
    filter.month ||
    filter.date ||
    filter.budget ||
    filter.style ||
    filter.visa
  );
  const profile = viewerId && !explicit ? await getOwnProfile(viewerId) : null;
  const band = BAND_MAX[profile?.budgetBand ?? ""];
  if (!profile || !(profile.dreamDestinations.length || band)) return { filter, auto: false };
  const country = profile.dreamDestinations.filter((c): c is Country =>
    (COUNTRIES as readonly string[]).includes(c),
  );
  return {
    filter: { ...filter, country: country.length ? country : undefined, budget: band },
    auto: true,
  };
}

/** Open groups closest to being full (home: "Yig'ilayotgan guruhlar"). */
export async function listForming(viewerId: string | null, limit = 3) {
  const { items } = await listFeed(viewerId, { page: 1 });
  return items
    .filter((t) => t.status === "open" && t.groupSizeMax)
    .map((t) => ({ ...t, fill: t.approvedCount / t.groupSizeMax! }))
    .sort((a, b) => b.fill - a.fill)
    .slice(0, limit);
}

/** Full trip for display, or null if hidden from this viewer. */
export async function getTripView(tripId: string, viewerId: string | null) {
  const [t] = await getDb().select().from(trips).where(eq(trips.id, tripId));
  if (!t) return null;
  const isOwner = !!viewerId && t.ownerUserId === viewerId;
  if (!isOwner && (t.status === "hidden" || t.status === "draft")) return null;
  if (viewerId && t.ownerUserId && (await getBlockedIds(viewerId)).includes(t.ownerUserId)) return null;
  const [withMeta] = await withCounts([t]);
  return { ...withMeta, isOwner };
}

export async function listMyTrips(userId: string) {
  const memberships = await getMemberships(userId);
  if (!memberships.size) return [];
  const rows = await getDb()
    .select(cardFields)
    .from(trips)
    .where(inArray(trips.id, [...memberships.keys()]))
    .orderBy(asc(trips.startDate));
  return (await withCounts(rows)).map((t) => ({ ...t, myStatus: memberships.get(t.id)! }));
}

export type UpdateTripPatch = Pick<
  TripInput,
  | "title"
  | "startDate"
  | "endDate"
  | "datePrecision"
  | "dateFlexDays"
  | "budgetMin"
  | "budgetMax"
  | "travelStyles"
  | "groupSizeMax"
  | "womenOnly"
  | "description"
>;
export type UpdateTripResult =
  | { ok: true }
  | {
      ok: false;
      error:
        | "not_found"
        | "forbidden"
        | "started"
        | "size_below_members"
        | "women_only_locked"
        | "women_only_unlock"
        | "women_only_creator"
        | "umrah_agency_only";
    };

/**
 * The organizer edits an open trip (not where it goes: people joined for the destination).
 * The row is locked like in join/leave, so the size check and the status flip never race a join.
 * People already in the group are told when the dates change.
 */
export async function updateTrip(
  userId: string,
  tripId: string,
  patch: UpdateTripPatch,
): Promise<UpdateTripResult> {
  const profile = patch.womenOnly ? await getJoinProfile(userId) : null;
  return getDb().transaction(async (tx) => {
    const [t] = await tx.select().from(trips).where(eq(trips.id, tripId)).for("update");
    if (!t) return { ok: false, error: "not_found" };
    if (t.ownerUserId !== userId) return { ok: false, error: "forbidden" };
    if (looksLikeUmrah({ ...t, title: patch.title, description: patch.description }))
      return { ok: false, error: "umrah_agency_only" };
    if (!["open", "full", "closed"].includes(t.status) || t.startDate <= todayISO())
      return { ok: false, error: "started" };
    const n = await approvedCount(tx, tripId);
    if (patch.groupSizeMax < n) return { ok: false, error: "size_below_members" };
    if (patch.womenOnly && !t.womenOnly) {
      if (profile?.gender !== "female") return { ok: false, error: "women_only_creator" };
      if (n > 1) return { ok: false, error: "women_only_locked" }; // others already joined a mixed group
    }
    // Women joined because the group was women-only: that promise can't be taken back.
    if (!patch.womenOnly && t.womenOnly && n > 1) return { ok: false, error: "women_only_unlock" };
    const status = t.status === "closed" ? "closed" : n >= patch.groupSizeMax ? "full" : "open";
    await tx
      .update(trips)
      .set({ ...patch, status })
      .where(eq(trips.id, tripId));
    const datesChanged = patch.startDate !== t.startDate || patch.endDate !== t.endDate;
    if (datesChanged) {
      for (const id of await approvedMemberIds(tx, tripId, userId))
        await notify(tx, id, "trip_updated", { tripId });
      await queueGroupPost(
        tx,
        tripId,
        "update",
        `${patch.startDate} – ${patch.endDate}`,
        await shareLink(tx, tripId),
      );
    }
    return { ok: true };
  });
}

/** Open public trips for the sitemap (never test samples, never hidden or closed ones). */
export async function listPublicTripsForSitemap(limit: number) {
  return getDb()
    .select({ id: trips.id, updatedAt: trips.updatedAt })
    .from(trips)
    .where(
      and(
        inArray(trips.status, ["open", "full"]),
        eq(trips.visibility, "public"),
        eq(trips.isTest, false),
        gte(trips.startDate, todayISO()),
      ),
    )
    .orderBy(desc(trips.updatedAt))
    .limit(limit);
}

export async function closeTrip(userId: string, tripId: string) {
  await getDb()
    .update(trips)
    .set({ status: "closed" })
    .where(
      and(
        eq(trips.id, tripId),
        eq(trips.ownerUserId, userId),
        // A moderator's hide or a finished trip must not turn back into a reachable "closed" one.
        inArray(trips.status, ["draft", "open", "full"]),
      ),
    );
}

/** Account deleted: the person's open listings stop taking people; their intents close. */
export async function closeOwnedListings(tx: DbOrTx, userId: string) {
  await tx
    .update(trips)
    .set({ status: "closed" })
    .where(and(eq(trips.ownerUserId, userId), inArray(trips.status, ["draft", "open", "full"])));
  await tx
    .update(travelIntents)
    .set({ status: "closed" })
    .where(and(eq(travelIntents.userId, userId), ne(travelIntents.status, "closed")));
}

export async function setTicketDeadline(tx: DbOrTx, tripId: string, day: string | null) {
  await tx.update(trips).set({ ticketDeadline: day }).where(eq(trips.id, tripId));
}

// ---- used by groups (inside its transactions) ----

export async function lockTripForJoin(tx: DbOrTx, tripId: string) {
  const [t] = await tx
    .select({
      ownerUserId: trips.ownerUserId,
      status: trips.status,
      startDate: trips.startDate,
      groupSizeMax: trips.groupSizeMax,
      ageMin: trips.ageMin,
      ageMax: trips.ageMax,
      womenOnly: trips.womenOnly,
      kind: trips.kind,
      ticketDeadline: trips.ticketDeadline,
    })
    .from(trips)
    .where(eq(trips.id, tripId))
    .for("update");
  return t ?? null;
}

export async function setTripStatus(tx: DbOrTx, tripId: string, status: "open" | "full") {
  await tx.update(trips).set({ status }).where(eq(trips.id, tripId));
}

// ---- intents ("I want to go to X on these dates") ----

export async function createIntent(userId: string, input: IntentInput) {
  if (!(await getJoinProfile(userId))) return { ok: false as const, error: "profile_required" as const };
  await getDb()
    .insert(travelIntents)
    .values({ ...input, userId });
  return { ok: true as const };
}

export async function listMyIntents(userId: string) {
  return getDb()
    .select()
    .from(travelIntents)
    .where(
      and(
        eq(travelIntents.userId, userId),
        eq(travelIntents.status, "active"),
        gte(travelIntents.endDate, todayISO()),
      ),
    )
    .orderBy(asc(travelIntents.startDate));
}

export async function closeIntent(userId: string, intentId: string) {
  await getDb()
    .update(travelIntents)
    .set({ status: "closed" })
    .where(and(eq(travelIntents.id, intentId), eq(travelIntents.userId, userId)));
}

export type TripCard = Awaited<ReturnType<typeof listFeed>>["items"][number];
