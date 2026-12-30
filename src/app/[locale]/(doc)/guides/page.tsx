import type { Metadata } from "next";
import { getTranslations } from "next-intl/server";
import { ArrowIcon, Display } from "@/components/clay";
import { Breadcrumbs, PublicFooter, PublicHeader } from "@/components/public/site-chrome";
import { GUIDES } from "@/content/guides";
import { Link } from "@/i18n/navigation";
import { APP_NAME } from "@/lib/config";
import { asLocale } from "@/lib/guard";
import { pageMetadata } from "@/lib/seo/metadata";

const PATH = "/guides";

export async function generateMetadata({ params }: PageProps<"/[locale]/guides">): Promise<Metadata> {
  const locale = asLocale((await params).locale);
  const t = await getTranslations({ locale, namespace: "pages.guides" });
  return pageMetadata({
    locale,
    path: PATH,
    title: t("metaTitle", { app: APP_NAME }),
    description: t("metaDescription"),
  });
}

export default async function GuidesIndex({ params }: PageProps<"/[locale]/guides">) {
  const locale = asLocale((await params).locale);
  const t = await getTranslations({ locale, namespace: "pages.guides" });

  return (
    <>
      <PublicHeader current="guides" />
      <Breadcrumbs locale={locale} items={[{ name: t("title"), path: `/${locale}${PATH}` }]} />
      <header className="flex flex-col gap-3 px-1 pb-2">
        <Display className="text-[clamp(36px,8vw,56px)] leading-[1.02]">{t("title")}</Display>
        <p className="text-[17px] leading-relaxed text-muted-foreground">{t("lead")}</p>
      </header>

      <ul className="flex flex-col gap-2">
        {GUIDES.map((g) => {
          const text = g.text[locale];
          return (
            <li key={g.slug}>
              <Link
                href={`/guides/${g.slug}`}
                className="press lift flex items-center gap-4 rounded-panel bg-card p-4 md:p-5"
              >
                <span className="flex min-w-0 flex-1 flex-col gap-1">
                  <h2 className="text-xl leading-snug font-semibold">{text.title}</h2>
                  <span className="text-[15px] leading-relaxed text-muted-foreground">
                    {text.description}
                  </span>
                </span>
                <span
                  className="flex size-12 flex-none items-center justify-center rounded-full bg-signal text-ink"
                  aria-hidden="true"
                >
                  <ArrowIcon />
                </span>
              </Link>
            </li>
          );
        })}
      </ul>

      <PublicFooter />
    </>
  );
}
