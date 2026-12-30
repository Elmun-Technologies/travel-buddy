import { hasLocale } from "next-intl";
import { getRequestConfig } from "next-intl/server";
import { locale as rootLocale } from "next/root-params";
import { routing } from "./routing";

export default getRequestConfig(async ({ locale: override }) => {
  const candidate = override ?? (await rootLocale());
  const locale = hasLocale(routing.locales, candidate) ? candidate : routing.defaultLocale;
  // Long texts live in their own files under their own namespace: legal documents
  // (messages/legal/<locale>.json → "legal") and public info pages (messages/pages/<locale>.json → "pages").
  const [main, legal, pages] = await Promise.all([
    import(`../../messages/${locale}.json`),
    import(`../../messages/legal/${locale}.json`),
    import(`../../messages/pages/${locale}.json`),
  ]);
  return {
    locale,
    messages: { ...main.default, legal: legal.default, pages: pages.default },
  };
});
