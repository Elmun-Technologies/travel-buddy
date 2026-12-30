import type { Metadata } from "next";
import { getTranslations } from "next-intl/server";
import { CheckIcon, Display, Panel } from "@/components/clay";
import { BOT_HREF, Breadcrumbs, PublicFooter, PublicHeader } from "@/components/public/site-chrome";
import { Link } from "@/i18n/navigation";
import { APP_NAME } from "@/lib/config";
import { asLocale } from "@/lib/guard";
import { pageMetadata } from "@/lib/seo/metadata";
import { cn } from "@/lib/utils";

const PATH = "/how-it-works";
type Item = { h: string; p: string };

export async function generateMetadata({ params }: PageProps<"/[locale]/how-it-works">): Promise<Metadata> {
  const locale = asLocale((await params).locale);
  const t = await getTranslations({ locale, namespace: "pages.how" });
  return pageMetadata({
    locale,
    path: PATH,
    title: t("metaTitle", { app: APP_NAME }),
    description: t("metaDescription"),
  });
}

// Public explainer: find people → join a trip → book with a verified agency, and the trust layer.
export default async function HowItWorks({ params }: PageProps<"/[locale]/how-it-works">) {
  const locale = asLocale((await params).locale);
  const t = await getTranslations({ locale, namespace: "pages.how" });
  const steps = t.raw("steps") as Item[];
  const badges = t.raw("badges") as Item[];
  const rules = t.raw("rules") as string[];

  return (
    <>
      <PublicHeader current="how" />
      <Breadcrumbs locale={locale} items={[{ name: t("kicker"), path: `/${locale}${PATH}` }]} />
      <header className="flex flex-col gap-3 px-1 pb-2">
        <span className="text-xs font-semibold tracking-[.06em] text-muted-foreground uppercase">
          {t("kicker")}
        </span>
        <Display className="text-[clamp(36px,8vw,56px)] leading-[1.02]">{t("title")}</Display>
        <p className="text-[17px] leading-relaxed text-muted-foreground">{t("lead", { app: APP_NAME })}</p>
      </header>

      <ol className="flex flex-col gap-2">
        {steps.map((s, i) => (
          <li key={s.h}>
            <Panel tone={i === 2 ? "dark" : "light"} className="flex flex-col gap-2">
              <span className={cn("font-display text-[40px] leading-none", i === 2 && "text-signal")}>
                0{i + 1}.
              </span>
              <h2 className="font-display text-[28px]">{s.h}</h2>
              <p className={cn("leading-relaxed", i === 2 ? "text-[#c9c9c9]" : "text-muted-foreground")}>
                {s.p}
              </p>
            </Panel>
          </li>
        ))}
      </ol>

      <Panel className="flex flex-col gap-4">
        <div>
          <h2 className="font-display text-[28px]">{t("badgesTitle")}</h2>
          <p className="mt-1 text-[15px] text-muted-foreground">{t("badgesLead")}</p>
        </div>
        <ul className="grid gap-2 sm:grid-cols-3">
          {badges.map((b) => (
            <li key={b.h} className="flex flex-col gap-1.5 rounded-[18px] bg-background p-4">
              <span className="text-lg font-semibold">{b.h}</span>
              <span className="text-[15px] leading-relaxed text-muted-foreground">{b.p}</span>
            </li>
          ))}
        </ul>
      </Panel>

      <div className="grid gap-2 sm:grid-cols-3">
        {(
          [
            ["womenTitle", "womenText", "soft"],
            ["familyTitle", "familyText", "light"],
            ["sosTitle", "sosText", "signal"],
          ] as const
        ).map(([h, p, tone]) => (
          <Panel key={h} tone={tone} className="flex flex-col gap-2">
            <h2 className="font-display text-2xl">{t(h)}</h2>
            <p className="text-[15px] leading-relaxed">{t(p)}</p>
          </Panel>
        ))}
      </div>

      <Panel className="flex flex-col gap-3">
        <h2 className="font-display text-2xl">{t("rulesTitle")}</h2>
        <ul className="flex flex-col gap-2 text-[15px]">
          {rules.map((r) => (
            <li key={r} className="flex gap-2">
              <CheckIcon className="mt-1 size-4 flex-none" />
              {r}
            </li>
          ))}
        </ul>
        <div className="flex flex-wrap gap-x-4">
          <Link
            href="/faq"
            className="inline-flex min-h-11 items-center font-medium underline underline-offset-2"
          >
            {t("moreFaq")}
          </Link>
          <Link
            href="/safety"
            className="inline-flex min-h-11 items-center font-medium underline underline-offset-2"
          >
            {t("moreSafety")}
          </Link>
        </div>
      </Panel>

      <Panel tone="blue" className="flex flex-col gap-3">
        <h2 className="font-display text-[32px] leading-tight">{t("ctaTitle")}</h2>
        <p className="leading-relaxed">{t("ctaText")}</p>
        <a
          href={BOT_HREF}
          className="press inline-flex min-h-12 items-center self-start rounded-full bg-white px-6 text-[15px] font-medium text-ink"
        >
          {t("cta")}
        </a>
      </Panel>

      <PublicFooter />
    </>
  );
}
