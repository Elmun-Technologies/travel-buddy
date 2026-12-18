import type { MetadataRoute } from "next";
import { getTranslations } from "next-intl/server";
import { APP_NAME } from "@/lib/config";
import { PWA_BACKGROUND, PWA_ICONS, PWA_SCOPE, PWA_START_URL, PWA_THEME } from "@/lib/pwa";

// Served at /manifest.webmanifest and linked from every page by Next. Brand from APP_NAME.
export default async function manifest(): Promise<MetadataRoute.Manifest> {
  const t = await getTranslations({ locale: "uz", namespace: "meta" });
  return {
    id: "/uz/home",
    name: APP_NAME,
    short_name: APP_NAME.slice(0, 12),
    description: t("description"),
    start_url: PWA_START_URL,
    scope: PWA_SCOPE,
    display: "standalone",
    orientation: "portrait",
    background_color: PWA_BACKGROUND,
    theme_color: PWA_THEME,
    lang: "uz",
    categories: ["travel", "social"],
    icons: [
      { src: PWA_ICONS.any192, sizes: "192x192", type: "image/png", purpose: "any" },
      { src: PWA_ICONS.any512, sizes: "512x512", type: "image/png", purpose: "any" },
      { src: PWA_ICONS.maskable192, sizes: "192x192", type: "image/png", purpose: "maskable" },
      { src: PWA_ICONS.maskable512, sizes: "512x512", type: "image/png", purpose: "maskable" },
    ],
  };
}
