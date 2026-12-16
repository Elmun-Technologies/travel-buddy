import NextLink from "next/link";
import { getTranslations } from "next-intl/server";
import { ArrowIcon } from "@/components/clay";
import { JsonLd } from "@/components/json-ld";
import { LegalLinks } from "@/components/legal/legal-links";
import { Link } from "@/i18n/navigation";
import { APP_NAME } from "@/lib/config";
import { breadcrumbs, type Crumb } from "@/lib/seo/jsonld";
import { siteBase } from "@/lib/seo/metadata";
import { cn } from "@/lib/utils";

// Shared chrome of the public info pages (how it works, for agencies, FAQ, guides): a light
// header with the sections and one way into the product, a breadcrumb trail, and a footer of links.

/** Landing CTAs go through /api/bot → t.me/<bot> (bot name is runtime env, pages are static). */
export const BOT_HREF = "/api/bot";

export type PublicSection = "how" | "agencies" | "faq" | "guides";
export const PUBLIC_PATHS: Record<PublicSection, string> = {
  how: "/how-it-works",
  agencies: "/for-agencies",
  faq: "/faq",
  guides: "/guides",
};

const pill = "inline-flex min-h-11 flex-none items-center rounded-full px-4 text-sm font-medium";

export async function PublicHeader({ current }: { current?: PublicSection }) {
  const t = await getTranslations("pages.nav");
  return (
    <header className="flex flex-col gap-2">
      <div className="flex items-center justify-between gap-3 rounded-full bg-card py-1.5 pr-1.5 pl-5">
        <Link href="/" className="flex min-h-11 items-center gap-2.5">
          <span className="size-6 rounded-full bg-ink" aria-hidden="true" />
          <span className="font-display text-lg font-medium">{APP_NAME}</span>
        </Link>
        <a
          href={BOT_HREF}
          className="press inline-flex min-h-11 items-center gap-1.5 rounded-full bg-ink px-4 text-sm font-medium text-white"
        >
          {t("start")}
          <ArrowIcon className="size-4" />
        </a>
      </div>
      <nav aria-label={t("label")} className="-mx-1 flex gap-2 overflow-x-auto px-1 pb-1">
        {(Object.keys(PUBLIC_PATHS) as PublicSection[]).map((k) => (
          <Link
            key={k}
            href={PUBLIC_PATHS[k]}
            aria-current={k === current ? "page" : undefined}
            className={cn(pill, k === current ? "bg-ink text-white" : "bg-card")}
          >
            {t(k)}
          </Link>
        ))}
      </nav>
    </header>
  );
}

/**
 * Visible trail plus the same trail as BreadcrumbList JSON-LD. `items` are the pages after Home;
 * the last one is the current page (not a link). Paths include the locale.
 */
export async function Breadcrumbs({ locale, items }: { locale: string; items: Crumb[] }) {
  const t = await getTranslations({ locale, namespace: "pages.nav" });
  const all: Crumb[] = [{ name: t("home"), path: `/${locale}` }, ...items];
  return (
    <>
      <nav aria-label={t("breadcrumbs")} className="px-1 text-sm text-muted-foreground">
        <ol className="flex flex-wrap items-center gap-x-1.5">
          {all.map((c, i) => (
            <li key={c.path} className="flex items-center gap-x-1.5">
              {i > 0 && <span aria-hidden="true">/</span>}
              {i < all.length - 1 ? (
                <NextLink
                  href={c.path}
                  className="inline-flex min-h-11 items-center underline-offset-4 hover:underline"
                >
                  {c.name}
                </NextLink>
              ) : (
                <span aria-current="page" className="inline-flex min-h-11 items-center text-foreground">
                  {c.name}
                </span>
              )}
            </li>
          ))}
        </ol>
      </nav>
      <JsonLd data={breadcrumbs(siteBase(), all)} />
    </>
  );
}

/** How it works · For agencies · FAQ · Guides · Safety (landing footer and info pages). */
export async function PublicLinks({ className }: { className?: string }) {
  const t = await getTranslations("pages.nav");
  const link = "inline-flex min-h-11 items-center underline underline-offset-2";
  return (
    <nav aria-label={t("label")} className={className ?? "flex flex-wrap gap-x-4 text-sm"}>
      {(Object.keys(PUBLIC_PATHS) as PublicSection[]).map((k) => (
        <Link key={k} href={PUBLIC_PATHS[k]} className={link}>
          {t(k)}
        </Link>
      ))}
    </nav>
  );
}

export async function PublicFooter() {
  const t = await getTranslations("footer");
  return (
    <footer className="mt-6 flex flex-col gap-2 px-1 pb-8 text-sm text-muted-foreground">
      <PublicLinks className="flex flex-wrap gap-x-4 text-sm text-foreground" />
      <LegalLinks />
      <span className="pt-2">{t("rights", { app: APP_NAME })}</span>
    </footer>
  );
}
