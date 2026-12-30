import type { Metadata } from "next";
import { getTranslations } from "next-intl/server";
import { RetryButton } from "@/components/pwa/retry-button";
import { APP_NAME } from "@/lib/config";

// Shown by the service worker when a page cannot be loaded (no network). Static: it is cached at
// install, so it must not depend on the signed-in person or any data.
export const metadata: Metadata = { robots: { index: false, follow: false } };

export default async function OfflinePage() {
  const t = await getTranslations("pwa");
  return (
    <main className="mx-auto flex max-w-md flex-1 flex-col items-center justify-center gap-4 px-6 py-24 text-center">
      <span className="font-display text-xl font-medium">{APP_NAME}</span>
      <h1 className="font-display text-[32px] leading-tight">{t("offlineTitle")}</h1>
      <p className="text-[15px] text-muted-foreground">{t("offlineText")}</p>
      <RetryButton label={t("retry")} />
    </main>
  );
}
