import type { Metadata } from "next";
import { routing } from "@/i18n/routing";
import { APP_NAME } from "@/lib/config";

/** Site base for absolute links (JSON-LD). Build-time on static pages, like metadataBase. */
export const siteBase = () => (process.env.APP_URL ?? "").replace(/\/$/, "");

/** Default share picture: a licensed group photo, already a JPEG for link-preview bots (public/og). */
export const DEFAULT_OG_IMAGE = { url: "/og/photos/hike-group.jpg", width: 1200, height: 797 } as const;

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
