import type { Metadata } from "next";
import { getTranslations } from "next-intl/server";
import { CheckIcon, Display, Panel } from "@/components/clay";
import { Breadcrumbs, PublicFooter, PublicHeader } from "@/components/public/site-chrome";
import { Link } from "@/i18n/navigation";
import { APP_NAME } from "@/lib/config";
import { asLocale } from "@/lib/guard";
import { pageMetadata } from "@/lib/seo/metadata";

const PATH = "/for-agencies";
type Item = { h: string; p: string };

export async function generateMetadata({ params }: PageProps<"/[locale]/for-agencies">): Promise<Metadata> {
  const locale = asLocale((await params).locale);
  const t = await getTranslations({ locale, namespace: "pages.agencies" });
  return pageMetadata({
    locale,
    path: PATH,
    title: t("metaTitle", { app: APP_NAME }),
    description: t("metaDescription"),
  });
}

// For travel agencies: why list here, how verification works, what the dashboard does, and
// registration (/agency/register). Promises only what the code does: no billing in the MVP.
export default async function ForAgencies({ params }: PageProps<"/[locale]/for-agencies">) {
  const locale = asLocale((await params).locale);
  const t = await getTranslations({ locale, namespace: "pages.agencies" });
  const why = t.raw("why") as Item[];
  const verify = t.raw("verify") as Item[];
  const panel = t.raw("panel") as string[];
  const register = (
    <Link
      href="/agency/register"
      className="press inline-flex min-h-12 items-center self-start rounded-full bg-ink px-6 text-[15px] font-medium text-white"
    >
      {t("cta")}
    </Link>
  );

  return (
    <>
      <PublicHeader current="agencies" />
      <Breadcrumbs locale={locale} items={[{ name: t("kicker"), path: `/${locale}${PATH}` }]} />
      <header className="flex flex-col gap-3 px-1 pb-2">
        <span className="text-xs font-semibold tracking-[.06em] text-muted-foreground uppercase">
          {t("kicker")}
        </span>
        <Display className="text-[clamp(36px,8vw,56px)] leading-[1.02]">{t("title")}</Display>
        <p className="text-[17px] leading-relaxed text-muted-foreground">{t("lead")}</p>
        {register}
      </header>

      <section className="flex flex-col gap-2" aria-labelledby="why">
        <h2 id="why" className="px-1 pt-2 font-display text-[32px]">
          {t("whyTitle")}
        </h2>
        <div className="grid gap-2 sm:grid-cols-2">
          {why.map((w) => (
            <Panel key={w.h} className="flex flex-col gap-2">
              <h3 className="text-lg font-semibold">{w.h}</h3>
              <p className="text-[15px] leading-relaxed text-muted-foreground">{w.p}</p>
            </Panel>
          ))}
        </div>
      </section>

      <Panel tone="dark" className="flex flex-col gap-4">
        <h2 className="font-display text-[32px]">{t("verifyTitle")}</h2>
        <ol className="flex flex-col gap-3">
          {verify.map((v, i) => (
            <li key={v.h} className="flex gap-4 border-t border-white/15 pt-3 first:border-t-0 first:pt-0">
              <span className="font-display text-[28px] leading-none text-signal">0{i + 1}</span>
              <div>
                <h3 className="text-lg font-semibold">{v.h}</h3>
                <p className="text-[15px] leading-relaxed text-[#c9c9c9]">{v.p}</p>
              </div>
            </li>
          ))}
        </ol>
      </Panel>

      <Panel className="flex flex-col gap-3">
        <h2 className="font-display text-2xl">{t("panelTitle")}</h2>
        <ul className="flex flex-col gap-2 text-[15px]">
          {panel.map((x) => (
            <li key={x} className="flex gap-2">
              <CheckIcon className="mt-1 size-4 flex-none" />
              {x}
            </li>
          ))}
        </ul>
      </Panel>

      <Panel tone="soft" className="flex flex-col gap-2">
        <h2 className="font-display text-2xl">{t("freeTitle")}</h2>
        <p className="text-[15px] leading-relaxed">{t("freeText")}</p>
      </Panel>

      <Panel className="flex flex-col gap-3">
        {register}
        <p className="text-[15px] text-muted-foreground">{t("ctaNote")}</p>
      </Panel>

      <PublicFooter />
    </>
  );
}
