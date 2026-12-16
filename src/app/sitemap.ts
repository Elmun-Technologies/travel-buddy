import type { MetadataRoute } from "next";
import { connection } from "next/server";
import { routing } from "@/i18n/routing";
import { GUIDES } from "@/content/guides";
import { COUNTRIES } from "@/lib/catalog";
import { listPricedCountries } from "@/modules/destinations/service";
import { listPublicTripsForSitemap } from "@/modules/trips/service";

// Public pages only: landing, info pages, guides, documents, destinations, visa, price pages with
// real data, and open trips. Runtime (reads the database). Production only, like robots.txt.
export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  await connection();
  const base = (process.env.APP_URL ?? "").replace(/\/$/, "");
  if (!base || process.env.APP_ENV !== "production") return [];
  const langs = (path: string) => ({
    languages: Object.fromEntries(routing.locales.map((l) => [l, `${base}/${l}${path}`])),
  });
  const entry = (path: string, priority: number, lastModified?: Date) =>
    routing.locales.map((l) => ({
      url: `${base}/${l}${path}`,
      lastModified,
      priority,
      alternates: langs(path),
    }));
  const [trips, priced] = await Promise.all([listPublicTripsForSitemap(500), listPricedCountries()]);
  return [
    ...entry("", 1),
    ...entry("/trips", 0.9),
    ...["/how-it-works", "/faq", "/guides"].flatMap((p) => entry(p, 0.8)),
    ...entry("/for-agencies", 0.6),
    ...GUIDES.flatMap((g) => entry(`/guides/${g.slug}`, 0.7, new Date(g.updated))),
    ...entry("/visa", 0.7),
    ...["/terms", "/privacy", "/safety", "/support"].flatMap((p) => entry(p, 0.3)),
    ...COUNTRIES.flatMap((c) => entry(`/destinations/${c}`, 0.7)),
    ...priced
      .filter((c) => (COUNTRIES as readonly string[]).includes(c))
      .flatMap((c) => entry(`/price/${c}`, 0.5)),
    ...trips.flatMap((t) => entry(`/trips/${t.id}`, 0.6, t.updatedAt)),
  ];
}
