import "server-only";
import type { TripCard, getTripView } from "@/modules/trips/service";
import type { getOwnProfile } from "@/modules/profiles/service";
import type { JoinState } from "@/modules/groups/service";

// The public shape of v1 resources. An explicit allow-list, so a new database column (a Telegram
// chat id, a link code...) never leaks to the app by accident. Money stays in minor units.

export function tripCardDto(t: TripCard) {
  return {
    id: t.id,
    kind: t.kind,
    title: t.title,
    country: t.destinationCountry,
    city: t.destinationCity,
    startDate: t.startDate,
    endDate: t.endDate,
    datePrecision: t.datePrecision,
    dateFlexDays: t.dateFlexDays,
    budget: { min: t.budgetMin, max: t.budgetMax, currency: t.currency },
    styles: t.travelStyles,
    groupSizeMax: t.groupSizeMax,
    approvedCount: t.approvedCount,
    spotsLeft: t.groupSizeMax == null ? null : Math.max(0, t.groupSizeMax - t.approvedCount),
    womenOnly: t.womenOnly,
    ageMin: t.ageMin,
    ageMax: t.ageMax,
    status: t.status,
    organizer: t.ownerUserId ? { id: t.ownerUserId, name: t.ownerName } : null,
    publicCode: t.publicCode,
    isTest: t.isTest,
  };
}

type TripView = NonNullable<Awaited<ReturnType<typeof getTripView>>>;

export function tripDetailDto(t: TripView, viewer: JoinState | null) {
  return {
    ...tripCardDto(t),
    description: t.description,
    accommodationPref: t.accommodationPref,
    clubId: t.clubId,
    isOwner: t.isOwner,
    // Signed-in viewers only: their membership and, if they can't join, the reason (same codes as the web).
    viewer: viewer
      ? { membership: viewer.membership, canJoin: viewer.denied === null, denied: viewer.denied }
      : null,
  };
}

type Profile = NonNullable<Awaited<ReturnType<typeof getOwnProfile>>>;

export function ownProfileDto(p: Profile) {
  return {
    displayName: p.displayName,
    birthDate: p.birthDate,
    gender: p.gender,
    showGender: p.showGender,
    city: p.city,
    country: p.country,
    languages: p.languages,
    bio: p.bio,
    hasAvatar: !!p.avatarKey,
    styles: p.travelStyles,
    interests: p.interests,
    groupPref: p.groupPref,
    dreamDestinations: p.dreamDestinations,
    budgetBand: p.budgetBand,
    verification: { telegram: p.telegramVerified, id: p.idVerified },
  };
}
