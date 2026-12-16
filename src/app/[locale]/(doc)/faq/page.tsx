import type { Metadata } from "next";
import { getTranslations } from "next-intl/server";
import { Display, Panel } from "@/components/clay";
import { JsonLd } from "@/components/json-ld";
import { Breadcrumbs, PublicFooter, PublicHeader } from "@/components/public/site-chrome";
import { Link } from "@/i18n/navigation";
import { APP_NAME } from "@/lib/config";
import { asLocale } from "@/lib/guard";
import { faqPage } from "@/lib/seo/jsonld";
import { pageMetadata, siteBase } from "@/lib/seo/metadata";

const PATH = "/faq";
type QA = { q: string; a: string };

export async function generateMetadata({ params }: PageProps<"/[locale]/faq">): Promise<Metadata> {
  const locale = asLocale((await params).locale);
  const t = await getTranslations({ locale, namespace: "pages.faq" });
  return pageMetadata({
    locale,
    path: PATH,
    title: t("metaTitle", { app: APP_NAME }),
    description: t("metaDescription"),
  });
}

// Answers match what the product actually does (checked against the code, PR notes in decisions.md).
// Every answer is visible text, and the same text goes into FAQPage JSON-LD.
export default async function Faq({ params }: PageProps<"/[locale]/faq">) {
  const locale = asLocale((await params).locale);
  const [t, tl, tn] = await Promise.all([
    getTranslations({ locale, namespace: "pages.faq" }),
    getTranslations({ locale, namespace: "legal.nav" }),
    getTranslations({ locale, namespace: "pages.nav" }),
  ]);
  const items = t.raw("items") as QA[];

  return (
    <>
      <PublicHeader current="faq" />
      <Breadcrumbs locale={locale} items={[{ name: t("title"), path: `/${locale}${PATH}` }]} />
      <header className="flex flex-col gap-3 px-1 pb-2">
        <Display className="text-[clamp(36px,8vw,56px)] leading-[1.02]">{t("title")}</Display>
        <p className="text-[17px] leading-relaxed text-muted-foreground">{t("lead")}</p>
      </header>

      {items.map((x) => (
        <Panel key={x.q} className="flex flex-col gap-2">
          <h2 className="text-xl leading-snug font-semibold">{x.q}</h2>
          <p className="text-[15px] leading-relaxed">{x.a}</p>
        </Panel>
      ))}

      <Panel tone="soft" className="flex flex-col gap-2">
        <h2 className="font-display text-2xl">{t("moreTitle")}</h2>
        <p className="text-[15px]">{t("moreText")}</p>
        <div className="flex flex-wrap gap-x-4">
          <Link
            href="/support"
            className="inline-flex min-h-11 items-center font-medium underline underline-offset-2"
          >
            {tl("support")}
          </Link>
          <Link
            href="/safety"
            className="inline-flex min-h-11 items-center font-medium underline underline-offset-2"
          >
            {tl("safety")}
          </Link>
          <Link
            href="/guides"
            className="inline-flex min-h-11 items-center font-medium underline underline-offset-2"
          >
            {tn("guides")}
          </Link>
        </div>
      </Panel>

      <PublicFooter />
      <JsonLd data={faqPage({ base: siteBase(), path: `/${locale}${PATH}`, locale, items })} />
    </>
  );
}
