import type { Metadata } from "next";
import { routing } from "@/i18n/routing";
import { APP_NAME } from "@/lib/config";

/** Site base for absolute links (JSON-LD). Build-time on static pages, like metadataBase. */
export const siteBase = () => (process.env.APP_URL ?? "").replace(/\/$/, "");

/** Default share picture: a licensed group photo, already a JPEG for link-preview bots (public/og). */
export const DEFAULT_OG_IMAGE = { url: "/og/photos/hike-group.jpg", width: 1200, height: 797 } as const;

/** JPEG copies of our licensed photos for link previews (public/og/photos): name → size. */
export const OG_PHOTOS: Record<string, { width: number; height: number }> = {
  almaty: { width: 1200, height: 675 },
  batumi: { width: 1200, height: 900 },
  campfire: { width: 1200, height: 675 },
  cappadocia: { width: 1200, height: 675 },
  dubai: { width: 1200, height: 675 },
  gergeti: { width: 1200, height: 800 },
  "hike-group": { width: 1200, height: 797 },
  "istanbul-galata": { width: 1200, height: 800 },
  kazbek: { width: 1200, height: 768 },
  samarkand: { width: 1200, height: 800 },
  "summit-group": { width: 1200, height: 800 },
};

/** Share picture for one of our photos, if a JPEG copy exists. */
export function ogPhoto(name: string | undefined, alt: string) {
  const size = name ? OG_PHOTOS[name] : undefined;
  return size ? { url: `/og/photos/${name}.jpg`, ...size, alt } : undefined;
}

const OG_LOCALE = { uz: "uz_UZ", ru: "ru_RU", en: "en_US" } as const;

/** canonical + hreflang (uz/ru/en and x-default → uz) for a path without the locale prefix. */
export function localeAlternates(locale: string, path: string): Metadata["alternates"] {
  return {
    canonical: `/${locale}${path}`,
    languages: {
      ...Object.fromEntries(routing.locales.map((l) => [l, `/${l}${path}`])),
      "x-default": `/${routing.defaultLocale}${path}`,
    },
  };
}

/**
 * Title, description, canonical/hreflang, Open Graph and Twitter card for a public page.
 * Page-level openGraph replaces the layout's (Next merges shallowly), so every field is set here.
 */
export function pageMetadata(o: {
  locale: string;
  path: string; // without locale, "" for the landing
  title: string;
  description: string;
  type?: "website" | "article";
  image?: { url: string; width: number; height: number; alt?: string };
}): Metadata {
  const image = { ...(o.image ?? DEFAULT_OG_IMAGE), alt: o.image?.alt ?? o.title };
  return {
    title: o.title,
    description: o.description,
    alternates: localeAlternates(o.locale, o.path),
    openGraph: {
      type: o.type ?? "website",
      siteName: APP_NAME,
      title: o.title,
      description: o.description,
      url: `/${o.locale}${o.path}`,
      locale: OG_LOCALE[o.locale as keyof typeof OG_LOCALE] ?? o.locale,
      images: [image],
    },
    twitter: {
      card: "summary_large_image",
      title: o.title,
      description: o.description,
      images: [image.url],
    },
  };
}
