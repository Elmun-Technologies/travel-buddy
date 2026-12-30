import "server-only";
import { getReliability } from "@/modules/reliability/service";
import { eq, inArray, sql } from "drizzle-orm";
import { onboardingDrafts, travelerProfiles } from "@/db/schema";
import { ageOn } from "@/lib/catalog";
import { getDb } from "@/lib/db";
import { hasTelegram } from "@/modules/auth/service";
import { isBlockedBetween } from "@/modules/moderation/service";
import { ratingsOf } from "@/modules/reviews/service";
import { deletedAmong, getPhoneVerified, isActiveUser } from "@/modules/users/service";
import { keepIdentity, type ProfileInput } from "./schema";

export async function getOwnProfile(userId: string) {
  const [p] = await getDb().select().from(travelerProfiles).where(eq(travelerProfiles.userId, userId));
  return p ?? null;
}

/** Create or update the profile. `created` is true the first time (onboarding finished). */
export async function saveProfile(userId: string, raw: ProfileInput) {
  const input = keepIdentity(raw, await getJoinProfile(userId));
  const telegramVerified = await hasTelegram(userId);
  return getDb().transaction(async (tx) => {
    const [row] = await tx
      .insert(travelerProfiles)
      .values({ userId, ...input, telegramVerified })
      .onConflictDoUpdate({ target: travelerProfiles.userId, set: { ...input, telegramVerified } })
      // xmax = 0 only for a freshly inserted row (Postgres): tells a new profile from an edit.
      .returning({ created: sql<boolean>`(xmax = 0)` });
    await tx.delete(onboardingDrafts).where(eq(onboardingDrafts.userId, userId));
    return { created: !!row?.created };
  });
}

/** Store a new picture key; returns the old one so the caller can delete the file. */
export async function replaceAvatar(userId: string, key: string | null) {
  const [old] = await getDb()
    .select({ key: travelerProfiles.avatarKey })
    .from(travelerProfiles)
    .where(eq(travelerProfiles.userId, userId));
  if (!old) return { ok: false as const, old: null };
  await getDb().update(travelerProfiles).set({ avatarKey: key }).where(eq(travelerProfiles.userId, userId));
  return { ok: true as const, old: old.key };
}

/** Picture of someone the viewer may see (not blocked, account alive); null otherwise. */
export async function avatarKeyFor(viewerId: string, userId: string) {
  if (viewerId !== userId && (await isBlockedBetween(viewerId, userId))) return null;
  if (viewerId !== userId && !(await isActiveUser(userId))) return null;
  const [p] = await getDb()
    .select({ key: travelerProfiles.avatarKey })
    .from(travelerProfiles)
    .where(eq(travelerProfiles.userId, userId));
  return p?.key ?? null;
}

export async function getDraft(userId: string) {
  const [d] = await getDb()
    .select({ data: onboardingDrafts.data, updatedAt: onboardingDrafts.updatedAt })
    .from(onboardingDrafts)
    .where(eq(onboardingDrafts.userId, userId));
  return d ? { data: d.data as Record<string, unknown>, savedAt: d.updatedAt.getTime() } : null;
}

export async function saveDraft(userId: string, data: Record<string, unknown>) {
  const now = new Date();
  await getDb()
    .insert(onboardingDrafts)
    .values({ userId, data, updatedAt: now })
    .onConflictDoUpdate({ target: onboardingDrafts.userId, set: { data, updatedAt: now } });
}

/** Display names for a set of users (trip cards, member lists). */
export async function getDisplayNames(userIds: string[]) {
  if (!userIds.length) return new Map<string, string>();
  const rows = await getDb()
    .select({ id: travelerProfiles.userId, name: travelerProfiles.displayName })
    .from(travelerProfiles)
    .where(inArray(travelerProfiles.userId, userIds));
  const gone = await deletedAmong(userIds); // deleted accounts are nameless at once
  return new Map(rows.filter((r) => !gone.has(r.id)).map((r) => [r.id, r.name]));
}

/** What other users may see. Never phone, never exact birth date; gender only if opted in. */
export async function getPublicProfile(viewerId: string, userId: string) {
  if (viewerId !== userId && (await isBlockedBetween(viewerId, userId))) return null;
  // Suspended and deleted accounts have no public profile.
  if (viewerId !== userId && !(await isActiveUser(userId))) return null;
  const p = await getOwnProfile(userId);
  if (!p) return null;
  const [phones, rel, rated] = await Promise.all([
    getPhoneVerified([userId]),
    getReliability([userId]),
    ratingsOf([userId]),
  ]);
  const phone = phones.get(userId) ?? false;
  return {
    userId,
    displayName: p.displayName,
    age: ageOn(p.birthDate),
    gender: p.showGender ? p.gender : null,
    city: p.city,
    country: p.country,
    languages: p.languages,
    travelStyles: p.travelStyles,
    interests: p.interests,
    bio: p.bio,
    avatar: p.avatarKey ? p.avatarKey.slice(8, 16) : null, // version for cache busting
    verified: { telegram: p.telegramVerified, phone, id: p.idVerified },
    reliability: rel.get(userId) ?? null, // "N/N safarga bordi"
    rating: rated.get(userId) ?? null, // average of 1–5, from 3 reviews on
  };
}

/** Fields needed for join eligibility. */
export async function getJoinProfile(userId: string) {
  const [p] = await getDb()
    .select({ birthDate: travelerProfiles.birthDate, gender: travelerProfiles.gender })
    .from(travelerProfiles)
    .where(eq(travelerProfiles.userId, userId));
  return p ?? null;
}

/** "Saqlash" on a destination: adds/removes it from the profile's dream destinations (used for matching). */
export async function setDreamDestination(userId: string, country: string, on: boolean) {
  const db = getDb();
  const [p] = await db
    .select({ list: travelerProfiles.dreamDestinations })
    .from(travelerProfiles)
    .where(eq(travelerProfiles.userId, userId));
  if (!p) return false;
  const list = on ? [...new Set([...p.list, country])].slice(0, 10) : p.list.filter((c) => c !== country);
  await db
    .update(travelerProfiles)
    .set({ dreamDestinations: list })
    .where(eq(travelerProfiles.userId, userId));
  return true;
}

/** What matching needs about trip organizers (age, interests, languages). */
export async function getMatchProfiles(userIds: string[]) {
  if (!userIds.length) return new Map<string, { age: number; interests: string[]; languages: string[] }>();
  const rows = await getDb()
    .select({
      id: travelerProfiles.userId,
      birthDate: travelerProfiles.birthDate,
      interests: travelerProfiles.interests,
      languages: travelerProfiles.languages,
    })
    .from(travelerProfiles)
    .where(inArray(travelerProfiles.userId, userIds));
  return new Map(
    rows.map((r) => [r.id, { age: ageOn(r.birthDate), interests: r.interests, languages: r.languages }]),
  );
}
