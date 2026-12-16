import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { getTranslations } from "next-intl/server";
import { CheckIcon, Display, Panel } from "@/components/clay";
import { JsonLd } from "@/components/json-ld";
import { BOT_HREF, Breadcrumbs, PublicFooter, PublicHeader } from "@/components/public/site-chrome";
import { GUIDES, getGuide, sourceDate, type GuideLink } from "@/content/guides";
import { Link } from "@/i18n/navigation";
import { countryName } from "@/lib/catalog";
import { APP_NAME } from "@/lib/config";
import { asLocale } from "@/lib/guard";
import { article } from "@/lib/seo/jsonld";
import { pageMetadata, siteBase } from "@/lib/seo/metadata";

export function generateStaticParams() {
  return GUIDES.map((g) => ({ slug: g.slug }));
}

const linkClass = "inline-flex min-h-11 items-center font-medium underline underline-offset-2";

export async function generateMetadata({ params }: PageProps<"/[locale]/guides/[slug]">): Promise<Metadata> {
  const { locale: l, slug } = await params;
  const locale = asLocale(l);
  const g = getGuide(slug);
  if (!g) return {};
  const text = g.text[locale];
  return pageMetadata({
    locale,
    path: `/guides/${g.slug}`,
    title: `${text.title} | ${APP_NAME}`,
    description: text.description,
    type: "article",
    image: {
      url: `/og/photos/${g.image.file}`,
      width: g.image.width,
      height: g.image.height,
      alt: text.title,
    },
  });
}

// One evergreen guide: sections with checked facts (source + date under each), a call to action,
// and internal links to the FAQ, visa page, destinations and other guides.
export default async function GuidePage({ params }: PageProps<"/[locale]/guides/[slug]">) {
  const { locale: l, slug } = await params;
  const locale = asLocale(l);
  const g = getGuide(slug);
  if (!g) notFound();
  const text = g.text[locale];
  const [t, tn, tl, tv, tnav] = await Promise.all([
    getTranslations({ locale, namespace: "pages.guides" }),
    getTranslations({ locale, namespace: "pages.nav" }),
    getTranslations({ locale, namespace: "legal.nav" }),
    getTranslations({ locale, namespace: "visa" }),
    getTranslations({ locale, namespace: "nav" }),
  ]);
  const linkLabel: Record<GuideLink, string> = {
    "/how-it-works": tn("how"),
    "/faq": tn("faq"),
    "/visa": tv("title"),
    "/safety": tl("safety"),
    "/for-agencies": tn("agencies"),
    "/trips": tnav("trips"),
  };
  const path = `/${locale}/guides/${g.slug}`;
  const cta =
    "press inline-flex min-h-12 items-center self-start rounded-full bg-white px-6 text-[15px] font-medium text-ink";

  return (
    <>
      <PublicHeader current="guides" />
      <Breadcrumbs
        locale={locale}
        items={[
          { name: t("title"), path: `/${locale}/guides` },
          { name: text.title, path },
        ]}
      />
      <article className="flex flex-col gap-2">
        <header className="flex flex-col gap-3 px-1 pb-2">
          <Display className="text-[clamp(32px,7vw,48px)] leading-[1.05]">{text.title}</Display>
          <p className="text-[17px] leading-relaxed text-muted-foreground">{text.lead}</p>
          <p className="text-sm text-muted-foreground">
            <time dateTime={g.updated}>{t("updated", { date: sourceDate(g.updated) })}</time>
          </p>
        </header>

        {text.sections.map((s) => (
          <Panel key={s.h} className="flex flex-col gap-3">
            <h2 className="font-display text-2xl">{s.h}</h2>
            {s.p.map((p) => (
              <p key={p} className="text-[15px] leading-relaxed">
                {p}
              </p>
            ))}
            {s.list && (
              <ul className="flex flex-col gap-1.5 text-[15px]">
                {s.list.map((x) => (
                  <li key={x} className="flex gap-2">
                    <CheckIcon className="mt-1 size-4 flex-none" />
                    {x}
                  </li>
                ))}
              </ul>
            )}
            {s.facts?.map((f) => (
              <figure key={f.text} className="flex flex-col gap-1 rounded-[18px] bg-background p-4">
                <blockquote className="text-[15px] leading-relaxed">{f.text}</blockquote>
                <figcaption className="text-sm text-muted-foreground">
                  {t("source", { source: f.source, date: sourceDate(f.date) })}
                </figcaption>
              </figure>
            ))}
          </Panel>
        ))}

        <p className="px-1 text-sm text-muted-foreground">{t("sourcesNote")}</p>

        <Panel tone="blue" className="flex flex-col gap-3">
          <h2 className="font-display text-[28px] leading-tight">{text.cta.title}</h2>
          <p className="leading-relaxed">{text.cta.text}</p>
          {g.ctaHref === "bot" ? (
            <a href={BOT_HREF} className={cta}>
              {text.cta.label}
            </a>
          ) : (
            <Link href={g.ctaHref} className={cta}>
              {text.cta.label}
            </Link>
          )}
        </Panel>
      </article>

      <Panel className="flex flex-col gap-3">
        <h2 className="text-xs font-semibold tracking-[.06em] text-muted-foreground uppercase">
          {t("related")}
        </h2>
        <div className="flex flex-wrap gap-x-4">
          {g.links.map((href) => (
            <Link key={href} href={href} className={linkClass}>
              {linkLabel[href]}
            </Link>
          ))}
        </div>
        <h2 className="pt-1 text-xs font-semibold tracking-[.06em] text-muted-foreground uppercase">
          {t("destinationsTitle")}
        </h2>
        <div className="flex flex-wrap gap-x-4">
          {g.destinations.map((c) => (
            <Link key={c} href={`/destinations/${c}`} className={linkClass}>
              {t("destinationLink", { country: countryName(c, locale) })}
            </Link>
          ))}
        </div>
        <h2 className="pt-1 text-xs font-semibold tracking-[.06em] text-muted-foreground uppercase">
          {t("otherGuides")}
        </h2>
        <ul className="flex flex-col">
          {g.related.map((r) => {
            const other = getGuide(r)!;
            return (
              <li key={r}>
                <Link href={`/guides/${r}`} className={linkClass}>
                  {other.text[locale].title}
                </Link>
              </li>
            );
          })}
        </ul>
      </Panel>

      <PublicFooter />
      <JsonLd
        data={article({
          base: siteBase(),
          path,
          locale,
          headline: text.title,
          description: text.description,
          published: g.published,
          modified: g.updated,
          image: `/og/photos/${g.image.file}`,
          publisher: APP_NAME,
        })}
      />
    </>
  );
}
