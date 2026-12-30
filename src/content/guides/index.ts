import { checkTourCompany } from "./check-tour-company";
import { companionAgreement } from "./companion-agreement";
import { firstTripAbroad } from "./first-trip-abroad";
import { soloTravelSafety } from "./solo-travel-safety";
import type { Guide } from "./types";
import { umrahLicense } from "./umrah-license";

export type { Guide, GuideFact, GuideLink, GuideSection, GuideText } from "./types";

/** Evergreen guides, in the order the index page lists them. Content lives in the repo (no CMS). */
export const GUIDES: readonly Guide[] = [
  firstTripAbroad,
  checkTourCompany,
  soloTravelSafety,
  umrahLicense,
  companionAgreement,
];

export const getGuide = (slug: string) => GUIDES.find((g) => g.slug === slug) ?? null;

/** One or two guides worth reading before a trip to this country (destination pages link them). */
export function guidesForCountry(country: string): Guide[] {
  const own = GUIDES.filter((g) => (g.destinations as readonly string[]).includes(country));
  const fallback = [firstTripAbroad, companionAgreement];
  return [...own, ...fallback.filter((g) => !own.includes(g))].slice(0, 2);
}

/** "2024-03-28" → "28.03.2024": the date style the sources use, same in every language. */
export const sourceDate = (iso: string) => iso.split("-").reverse().join(".");
