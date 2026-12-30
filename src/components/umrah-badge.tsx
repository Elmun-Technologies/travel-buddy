import { getLocale, getTranslations } from "next-intl/server";
import { APP_NAME } from "@/lib/config";
import { cn } from "@/lib/utils";

// On the server (browsers often lack Uzbek month names): "1-mart, 2027".
const longDate = (iso: string, locale: string) =>
  new Intl.DateTimeFormat(locale, { day: "numeric", month: "long", year: "numeric", timeZone: "UTC" }).format(
    new Date(iso),
  );

/**
 * "Umra litsenziyasi tasdiqlangan · amal qilish muddati …": the agency's umrah licence was checked by
 * our team and is valid. Shown on umrah tours and in the agency's own cabinet.
 */
export async function UmrahLicenceBadge({
  licence,
  className,
}: {
  licence: { number: string; issuer: string; validUntil: string };
  className?: string;
}) {
  const [t, locale] = await Promise.all([getTranslations("trust"), getLocale()]);
  return (
    <div
      data-testid="umrah-licence-badge"
      className={cn("flex flex-col gap-0.5 rounded-[14px] bg-blue-soft px-3 py-2 text-blue-ink", className)}
    >
      <span className="text-sm font-semibold">
        ✓ {t("licenceBadge", { date: longDate(licence.validUntil, locale) })}
      </span>
      <span className="text-xs">
        {t("licenceBadgeDetail", { number: licence.number, issuer: licence.issuer, appName: APP_NAME })}
      </span>
    </div>
  );
}
