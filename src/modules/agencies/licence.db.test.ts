// Umrah licence gate against a real Postgres (runs when DATABASE_URL is set).
import { and, eq, inArray, sql } from "drizzle-orm";
import { afterAll, describe, expect, it } from "vitest";
import { agencyLicences, auditLogs, notifications, trips, users } from "@/db/schema";
import { getDb } from "@/lib/db";
import { applyAdminOp } from "@/modules/admin/service";
import { loginWithTelegram, verifyPhoneFromTelegram } from "@/modules/auth/service";
import { saveProfile } from "@/modules/profiles/service";
import type { TripInput } from "@/modules/trips/schema";
import { createTrip, getTripView } from "@/modules/trips/service";
import { enforceUmrahLicences, submitLicence, validLicence } from "./licence";
import {
  closeOffer,
  createOffer,
  getOffer,
  registerAgency,
  submitLead,
  updateOffer,
  type OfferInput,
} from "./service";

const run = !!process.env.DATABASE_URL;
const day = (n: number, from = new Date()) =>
  new Date(from.getTime() + n * 86_400_000).toISOString().slice(0, 10);
const base = Math.floor(Math.random() * 1e9) + 2.4e10;
const created: string[] = [];
const NAME = "TEST Umra Licence";

async function newUser(n: number) {
  const res = await loginWithTelegram({ id: base + n, first_name: `U${n}` }, "uz");
  if (!res.ok) throw new Error("login failed");
  created.push(res.userId);
  await saveProfile(res.userId, {
    displayName: `TEST umra ${n}`,
    birthDate: "1990-03-01",
    gender: "male",
    showGender: false,
    city: null,
    country: "UZ",
    languages: ["uz"],
    travelStyles: [],
    interests: [],
    bio: null,
  });
  expect(await verifyPhoneFromTelegram(base + n, `+99897${String(base + n).slice(-7)}`)).toBe("ok");
  return res.userId;
}

const umrah = (over: Partial<OfferInput> = {}): OfferInput => ({
  title: "TEST Ramazon umrasi",
  destinationCountry: "SA",
  destinationCity: "Makkah",
  startDate: day(40),
  endDate: day(50),
  price: 1500,
  currency: "USD",
  seats: 10,
  includes: ["Hotel"],
  excludes: [],
  itinerary: [],
  refundPolicy: null,
  description: null,
  travelStyles: [],
  umrah: true,
  ...over,
});

async function makeAgency(owner: string, admin: string, suffix: string) {
  const reg = await registerAgency(owner, {
    name: `${NAME} ${suffix}`,
    legalName: null,
    taxId: null,
    phone: "+998901112233",
    website: null,
    description: null,
    country: "UZ",
    city: null,
  });
  if (!reg.ok) throw new Error("register");
  expect(await applyAdminOp(admin, { op: "agencyorg.verify", id: reg.id }, null)).toBe(true);
  return reg.id;
}

const notes = async (userId: string, type: string) =>
  (
    await getDb()
      .select({ payload: notifications.payload })
      .from(notifications)
      .where(and(eq(notifications.userId, userId), eq(notifications.type, type)))
  ).length;

describe.runIf(run)("umrah licence gate (db)", () => {
  afterAll(async () => {
    const db = getDb();
    const mine = sql`(select id from agencies where name like ${`${NAME}%`})`;
    await db.execute(sql`delete from leads where agency_id in ${mine}`);
    await db.execute(sql`delete from tour_offers where agency_id in ${mine}`);
    await db.execute(sql`delete from trips where agency_id in ${mine}`);
    await db.execute(sql`delete from agencies where name like ${`${NAME}%`}`);
    await db.delete(auditLogs).where(inArray(auditLogs.actorId, created));
    await db.delete(trips).where(inArray(trips.ownerUserId, created));
    await db.delete(users).where(inArray(users.id, created));
  });

  it("no licence → no umrah tour (ticked or recognised); approved licence → badge; revoke hides at once", async () => {
    const [owner, admin, traveler] = [await newUser(1), await newUser(2), await newUser(3)];
    const agencyId = await makeAgency(owner, admin, "A");

    // ticked, or not ticked but clearly umrah: both need the licence
    expect(await createOffer(owner, umrah())).toEqual({ ok: false, error: "umrah_licence_required" });
    expect(await createOffer(owner, umrah({ umrah: false }))).toEqual({
      ok: false,
      error: "umrah_licence_required",
    });
    expect(
      await createOffer(
        owner,
        umrah({ umrah: false, destinationCity: "Jeddah", title: "TEST Umrah 10 days" }),
      ),
    ).toEqual({ ok: false, error: "umrah_licence_required" });
    // umrah elsewhere than Saudi Arabia is refused outright
    expect(await createOffer(owner, umrah({ destinationCountry: "TR", destinationCity: null }))).toEqual({
      ok: false,
      error: "umrah_country",
    });
    // ordinary Saudi tourism needs no licence
    const riyadh = await createOffer(
      owner,
      umrah({ umrah: false, destinationCity: "Riyadh", title: "TEST AlUla" }),
    );
    expect(riyadh.ok).toBe(true);

    // pending licence: still not enough
    const sub = await submitLicence(
      agencyId,
      { number: "UM-001", issuer: "Din ishlari qo'mitasi", validUntil: day(200) },
      "agency/00000000-0000-4000-8000-000000000001.webp",
    );
    expect(sub.stale).toEqual([]);
    expect(await createOffer(owner, umrah())).toEqual({ ok: false, error: "umrah_licence_required" });
    // a second submission replaces the waiting one (its photo is returned for deletion)
    const sub2 = await submitLicence(
      agencyId,
      { number: "UM-002", issuer: "Din ishlari qo'mitasi", validUntil: day(200) },
      "agency/00000000-0000-4000-8000-000000000002.webp",
    );
    expect(sub2.stale).toEqual(["agency/00000000-0000-4000-8000-000000000001.webp"]);

    // admin approves (audited, agency told)
    expect(await applyAdminOp(admin, { op: "licence.approve", id: sub2.id }, null)).toBe(true);
    expect(await applyAdminOp(admin, { op: "licence.approve", id: sub2.id }, null)).toBe(false); // once
    expect(await notes(owner, "licence_approved")).toBe(1);
    const [audit] = await getDb()
      .select()
      .from(auditLogs)
      .where(and(eq(auditLogs.actorId, admin), eq(auditLogs.action, "licence.approve")));
    expect(audit).toMatchObject({ targetType: "licence", targetId: sub2.id });

    const made = await createOffer(owner, umrah({ umrah: false })); // recognised → flagged
    if (!made.ok) throw new Error("umrah offer");
    const view = await getOffer(made.id);
    expect(view?.isUmrah).toBe(true);
    expect(view?.umrahLicence).toMatchObject({ number: "UM-002", validUntil: day(200) });
    expect((await submitLead(traveler, made.id, null, 2)).ok).toBe(true);

    // revoke: umrah tours disappear at once, the ordinary one stays; no reopening without a licence
    expect(await applyAdminOp(admin, { op: "licence.revoke", id: sub2.id, note: "fake" }, null)).toBe(true);
    expect(await getTripView(made.id, traveler)).toBeNull();
    expect((await getTripView(riyadh.ok ? riyadh.id : "", traveler))?.status).toBe("open");
    expect(await validLicence(getDb(), agencyId)).toBeNull();
    expect(await closeOffer(owner, made.id, false)).toBe(false);
    expect(await updateOffer(owner, made.id, umrah())).toEqual({
      ok: false,
      error: "umrah_licence_required",
    });
  });

  it("independent travellers can't open an umrah group; the reason is explained", async () => {
    const organizer = await newUser(10);
    const trip = {
      title: "TEST Umra guruhi",
      destinationCountry: "SA",
      destinationCity: null,
      startDate: day(30),
      endDate: day(40),
      dateFlexDays: 0,
      budgetMin: null,
      budgetMax: null,
      currency: "USD",
      travelStyles: [],
      groupSizeMax: 6,
      ageMin: null,
      ageMax: null,
      womenOnly: false,
      accommodationPref: "any" as const,
      description: null,
      datePrecision: "exact" as const,
    } satisfies TripInput;
    expect(await createTrip(organizer, trip)).toEqual({ ok: false, error: "umrah_agency_only" });
    expect(
      await createTrip(organizer, { ...trip, title: "TEST Saudiya", destinationCity: "Madinah" }),
    ).toEqual({
      ok: false,
      error: "umrah_agency_only",
    });
    // a Saudi trip that isn't a pilgrimage is fine…
    const ok = await createTrip(organizer, { ...trip, title: "TEST Riyod va AlUla" });
    if (!ok.ok) throw new Error("riyadh trip");
    // …but can't be turned into one by editing the note
    const { updateTrip } = await import("@/modules/trips/service");
    const patch = {
      title: "TEST Riyod va AlUla",
      startDate: trip.startDate,
      endDate: trip.endDate,
      datePrecision: "exact" as const,
      dateFlexDays: 0,
      budgetMin: null,
      budgetMax: null,
      travelStyles: [],
      groupSizeMax: 6,
      womenOnly: false,
    };
    expect(await updateTrip(organizer, ok.id, { ...patch, description: "Umra ham qilamiz" })).toEqual({
      ok: false,
      error: "umrah_agency_only",
    });
    expect(await updateTrip(organizer, ok.id, { ...patch, description: "Cho'l safari" })).toEqual({
      ok: true,
    });
  });

  it("worker: reminder 14 days ahead, expiry hides umrah tours and tells the agency; renewal brings them back", async () => {
    const [owner, admin, staffless] = [await newUser(20), await newUser(21), await newUser(22)];
    void staffless;
    const agencyId = await makeAgency(owner, admin, "B");
    const today = day(0);
    const sub = await submitLicence(
      agencyId,
      { number: "UM-100", issuer: "Qo'mita", validUntil: day(10) },
      "agency/00000000-0000-4000-8000-000000000003.webp",
    );
    expect(await applyAdminOp(admin, { op: "licence.approve", id: sub.id }, null)).toBe(true);
    const tour = await createOffer(owner, umrah({ startDate: day(5), endDate: day(15) }));
    if (!tour.ok) throw new Error("tour");

    // within 14 days of the end: one reminder, only once
    await enforceUmrahLicences(getDb(), today);
    await enforceUmrahLicences(getDb(), today);
    expect(await notes(owner, "licence_expiring")).toBe(1);
    expect((await getTripView(tour.id, null))?.status).toBe("open");

    // the day after it ends: hidden, agency told once
    const after = day(11);
    const r = await enforceUmrahLicences(getDb(), after);
    expect(r.expired).toBeGreaterThanOrEqual(1);
    await enforceUmrahLicences(getDb(), after);
    expect(await notes(owner, "licence_expired")).toBe(1);
    const [held] = await getDb()
      .select({ status: trips.status, held: trips.hiddenByLicenceAt })
      .from(trips)
      .where(eq(trips.id, tour.id));
    expect(held.status).toBe("hidden");
    expect(held.held).not.toBeNull();
    // and no request gets through meanwhile
    expect(await submitLead(owner, tour.id, null, 1)).toEqual({ ok: false, error: "closed" });

    // renewal approved → the tour is back, as it was
    const renew = await submitLicence(
      agencyId,
      { number: "UM-101", issuer: "Qo'mita", validUntil: day(400) },
      "agency/00000000-0000-4000-8000-000000000004.webp",
    );
    expect(await applyAdminOp(admin, { op: "licence.approve", id: renew.id }, null)).toBe(true);
    const [back] = await getDb()
      .select({ status: trips.status, held: trips.hiddenByLicenceAt })
      .from(trips)
      .where(eq(trips.id, tour.id));
    expect(back).toEqual({ status: "open", held: null });

    // an expired licence can't be approved
    const stale = await submitLicence(
      agencyId,
      { number: "UM-102", issuer: "Qo'mita", validUntil: day(1) },
      "agency/00000000-0000-4000-8000-000000000005.webp",
    );
    await getDb()
      .update(agencyLicences)
      .set({ validUntil: day(-1) })
      .where(eq(agencyLicences.id, stale.id));
    expect(await applyAdminOp(admin, { op: "licence.approve", id: stale.id }, null)).toBe(false);
  });

  it("worker safety net: a live umrah tour without any valid licence is hidden; older tours get flagged", async () => {
    const [owner, admin] = [await newUser(30), await newUser(31)];
    const agencyId = await makeAgency(owner, admin, "C");
    // a tour from before the umrah flag existed (inserted directly, as old data would be)
    const [old] = await getDb()
      .insert(trips)
      .values({
        kind: "agency",
        agencyId,
        title: "TEST Umra paketi (eski)",
        destinationCountry: "SA",
        destinationCity: "Jeddah",
        startDate: day(20),
        endDate: day(30),
        status: "open",
        isTest: true,
      })
      .returning({ id: trips.id });
    const r = await enforceUmrahLicences(getDb());
    expect(r.flagged).toBeGreaterThanOrEqual(1);
    const [row] = await getDb()
      .select({ isUmrah: trips.isUmrah, status: trips.status })
      .from(trips)
      .where(eq(trips.id, old.id));
    expect(row).toEqual({ isUmrah: true, status: "hidden" });
  });
});
