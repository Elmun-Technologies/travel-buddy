// Umrah (and hajj) trips. Uzbek law: only agencies with a separate licence from the Committee on
// Religious Affairs may organise them. Agencies tick "Umra turi" explicitly; this check also catches a
// pilgrimage that was not ticked (or an independent "umra guruhi"), so the rule can't be dodged by
// leaving the box empty. Saudi Arabia alone is not enough: tourism there (Riyadh, AlUla) stays open.

export const UMRAH_COUNTRY = "SA";

// Cities that only pilgrims visit (Makkah is closed to non-Muslims). Latin, Cyrillic and Arabic spellings.
const HOLY_CITIES =
  /\b(makk?ah?|mecca|mekk?a|madina[h]?|medina[h]?|madinah?\s*al?\s*munawwara)\b|макк?а|мекк?а|медин|мадин|مكة|المدينة/i;

// "umra", "umrah", "ziyorat", "hajj"/"haj" and Cyrillic forms (umra, ҳаж, хадж, умра, зиёрат).
const PILGRIMAGE =
  /\b(umr[ao]h?|umra[a-z']*|ziyorat[a-z']*|haj{1,2}|hajj[a-z']*|ziyarat)\b|умр[аы]|зиёрат|зиярат|ҳаж|хадж|عمرة|الحج/i;

export type UmrahProbe = {
  destinationCountry: string;
  destinationCity?: string | null;
  title?: string | null;
  description?: string | null;
};

/** Is this a pilgrimage (umrah/hajj) to Saudi Arabia, judging by its place and words? */
export function looksLikeUmrah(p: UmrahProbe) {
  if (p.destinationCountry !== UMRAH_COUNTRY) return false;
  if (p.destinationCity && HOLY_CITIES.test(p.destinationCity)) return true;
  const text = [p.title, p.description].filter(Boolean).join(" ");
  return PILGRIMAGE.test(text) || HOLY_CITIES.test(text);
}
