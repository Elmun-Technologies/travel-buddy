"use client";

import { useTranslations } from "next-intl";
import { Link } from "@/i18n/navigation";

/**
 * Why a traveler can't open an umrah group: by law only agencies holding a Committee on Religious
 * Affairs licence organise umrah; their checked tours are one tap away.
 */
export function UmrahNotice() {
  const t = useTranslations("trust");
  return (
    <div
      role="alert"
      data-testid="umrah-notice"
      className="flex flex-col gap-2 rounded-[18px] bg-blue-soft p-4 text-blue-ink"
    >
      <span className="font-semibold">{t("umrahAgencyOnlyTitle")}</span>
      <p className="text-sm">{t("umrahAgencyOnly")}</p>
      <Link
        href="/trips?country=SA"
        className="press inline-flex min-h-11 items-center self-start rounded-full bg-ink px-5 text-sm font-medium text-white"
      >
        {t("umrahSeeTours")}
      </Link>
    </div>
  );
}
