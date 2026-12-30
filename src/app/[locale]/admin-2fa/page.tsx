import { Suspense } from "react";
import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { getTranslations } from "next-intl/server";
import { Display, Panel } from "@/components/clay";
import { PageLoading } from "@/components/page-loading";
import { redirect } from "@/i18n/navigation";
import { APP_NAME } from "@/lib/config";
import { asLocale } from "@/lib/guard";
import { getSessionUser } from "@/lib/session";
import { freshForEnrol } from "@/modules/admin-mfa/policy";
import { mfaConfigured, recoveryLeft } from "@/modules/admin-mfa/service";
import { MfaEnrol, MfaVerify } from "./ui";

export const metadata: Metadata = { robots: { index: false, follow: false } };

export default function AdminTwoStepPage(props: PageProps<"/[locale]/admin-2fa">) {
  return (
    <Suspense fallback={<PageLoading />}>
      <TwoStep {...props} />
    </Suspense>
  );
}

// Admin two-step sign-in: set up an authenticator app (first time) or enter its code (every session).
// Only for people whose admin rights are otherwise valid; everyone else gets a plain 404.
async function TwoStep({ params, searchParams }: PageProps<"/[locale]/admin-2fa">) {
  const locale = asLocale((await params).locale);
  const user = await getSessionUser();
  const mfa = user?.adminMfa;
  if (!user || !mfa) notFound();
  const setup = (await searchParams).setup === "1";
  // already in: back to the panel (unless a voluntary set-up was asked for)
  if (mfa.state === "done" || (mfa.state === "off" && !setup)) return redirect({ href: "/admin", locale });
  const t = await getTranslations("trust");
  const enrol = mfa.state === "enrol" || mfa.state === "off";
  return (
    <div className="mx-auto flex w-full max-w-lg flex-col gap-3 px-3 py-6">
      <Display className="px-1 text-[34px]">
        {APP_NAME} · {t("mfaTitle")}
      </Display>
      {enrol ? (
        !mfaConfigured() ? (
          <Panel tone="signal">{t("mfaNotConfigured")}</Panel>
        ) : !freshForEnrol(mfa.sessionAt) ? (
          <Panel tone="signal" className="flex flex-col gap-2">
            <span>{t("mfaStale")}</span>
          </Panel>
        ) : (
          <MfaEnrol />
        )
      ) : (
        <MfaVerify left={await recoveryLeft(user.id)} />
      )}
    </div>
  );
}
