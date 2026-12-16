// Structured data (schema.org JSON-LD) for public pages. Pure functions: no env, no database.
// Callers pass the site base (APP_URL) so the same builders work at build time and per request.
// Rule: only facts we actually have. No ratings, reviews or counts are ever added here.

type Thing = { "@context"?: "https://schema.org"; "@type": string; [key: string]: unknown };

/** Absolute URL from the site base and a path ("/uz/faq"). Without a base the path stays relative. */
export function absoluteUrl(base: string | null | undefined, path: string): string {
  const b = (base ?? "").replace(/\/$/, "");
  const p = path.startsWith("/") ? path : `/${path}`;
  return `${b}${p}`;
}

const ctx = <T extends Thing>(t: T): T & { "@context": "https://schema.org" } => ({
  "@context": "https://schema.org",
  ...t,
});

/** Drops undefined/null/empty-string/empty-array fields so the output carries only real values. */
function clean<T extends Record<string, unknown>>(o: T): T {
  return Object.fromEntries(
    Object.entries(o).filter(
      ([, v]) => v !== undefined && v !== null && v !== "" && !(Array.isArray(v) && v.length === 0),
    ),
  ) as T;
}

export function organization(o: { base: string; name: string; description?: string }) {
  const url = absoluteUrl(o.base, "/");
  return ctx(
    clean({
      "@type": "Organization",
      "@id": `${url}#organization`,
      name: o.name,
      url,
      description: o.description,
    }),
  );
}

export function webSite(o: { base: string; name: string; description?: string; locales: readonly string[] }) {
  const url = absoluteUrl(o.base, "/");
  return ctx(
    clean({
      "@type": "WebSite",
      "@id": `${url}#website`,
      name: o.name,
      url,
      description: o.description,
      inLanguage: [...o.locales],
      publisher: { "@id": `${url}#organization` },
    }),
  );
}

export type Crumb = { name: string; path: string };

export function breadcrumbs(base: string, items: Crumb[]) {
  return ctx({
    "@type": "BreadcrumbList",
    itemListElement: items.map((c, i) => ({
      "@type": "ListItem",
      position: i + 1,
      name: c.name,
      item: absoluteUrl(base, c.path),
    })),
  });
}

export function faqPage(o: {
  base: string;
  path: string;
  locale: string;
  items: { q: string; a: string }[];
}) {
  return ctx({
    "@type": "FAQPage",
    url: absoluteUrl(o.base, o.path),
    inLanguage: o.locale,
    mainEntity: o.items.map((x) => ({
      "@type": "Question",
      name: x.q,
      acceptedAnswer: { "@type": "Answer", text: x.a },
    })),
  });
}

export function article(o: {
  base: string;
  path: string;
  locale: string;
  headline: string;
  description: string;
  published: string; // YYYY-MM-DD
  modified: string; // YYYY-MM-DD
  image?: string; // site path
  publisher: string;
}) {
  const home = absoluteUrl(o.base, "/");
  return ctx(
    clean({
      "@type": "Article",
      headline: o.headline,
      description: o.description,
      inLanguage: o.locale,
      datePublished: o.published,
      dateModified: o.modified,
      mainEntityOfPage: absoluteUrl(o.base, o.path),
      image: o.image ? [absoluteUrl(o.base, o.image)] : undefined,
      author: { "@type": "Organization", name: o.publisher, url: home },
      publisher: { "@type": "Organization", name: o.publisher, url: home },
    }),
  );
}

export type TripInput = {
  base: string;
  path: string;
  name: string;
  description?: string | null;
  countryName: string;
  countryCode: string;
  city?: string | null;
  /** Only real dates: trips with "this month / next month" dates pass null. */
  startDate?: string | null;
  endDate?: string | null;
  /** Agency tours only, and only with a real price (minor units). */
  offer?: {
    priceMinor: number;
    currency: string;
    seatsAvailable: number;
    agencyName: string;
  } | null;
};

export function touristTrip(t: TripInput) {
  const url = absoluteUrl(t.base, t.path);
  const place = clean({
    "@type": "Place",
    name: t.city ? `${t.city}, ${t.countryName}` : t.countryName,
    address: clean({ "@type": "PostalAddress", addressCountry: t.countryCode, addressLocality: t.city }),
  });
  const offer =
    t.offer && Number.isFinite(t.offer.priceMinor) && t.offer.priceMinor > 0
      ? {
          "@type": "Offer",
          price: (t.offer.priceMinor / 100).toFixed(2),
          priceCurrency: t.offer.currency,
          availability:
            t.offer.seatsAvailable > 0 ? "https://schema.org/InStock" : "https://schema.org/SoldOut",
          url,
          seller: { "@type": "Organization", name: t.offer.agencyName },
        }
      : undefined;
  return ctx(
    clean({
      "@type": "TouristTrip",
      name: t.name,
      description: t.description?.trim() || undefined,
      url,
      itinerary: place,
      ...(t.startDate && t.endDate ? { startDate: t.startDate, endDate: t.endDate } : {}),
      provider: t.offer ? { "@type": "Organization", name: t.offer.agencyName } : undefined,
      offers: offer,
    }),
  );
}

/** JSON for a <script type="application/ld+json">: "<" is escaped so text can never close the tag. */
export function serializeJsonLd(data: unknown): string {
  return JSON.stringify(data).replace(/</g, "\\u003c").replace(/>/g, "\\u003e").replace(/&/g, "\\u0026");
}
