import type { Country } from "@/lib/catalog";
import type { Locale } from "@/i18n/routing";

/**
 * A checked fact: the sentence, where it was published and when (YYYY-MM-DD). Only facts already
 * cited in docs/marketing are used; source and date are shown under the fact on the page.
 */
export type GuideFact = { text: string; source: string; date: string };

export type GuideSection = {
  h: string;
  p: string[];
  /** Optional checklist shown after the paragraphs. */
  list?: string[];
  facts?: GuideFact[];
};

export type GuideText = {
  title: string;
  /** Meta description: one or two sentences, ≤ 170 characters. */
  description: string;
  lead: string;
  sections: GuideSection[];
  cta: { title: string; text: string; label: string };
};

/** Internal pages a guide can link to (paths without the locale prefix). */
export type GuideLink = "/how-it-works" | "/faq" | "/visa" | "/safety" | "/for-agencies" | "/trips";

export type Guide = {
  slug: string;
  published: string; // YYYY-MM-DD
  updated: string; // YYYY-MM-DD
  /** Share picture: a file in public/og/photos (licensed, see public/photos/CREDITS.md). */
  image: { file: string; width: number; height: number };
  /** Where the final call to action leads: the Telegram bot or an internal page. */
  ctaHref: "bot" | GuideLink;
  links: GuideLink[];
  destinations: Country[];
  related: string[];
  text: Record<Locale, GuideText>;
};
