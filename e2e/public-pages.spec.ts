import { expect, test, type Page } from "@playwright/test";
import { GUIDES } from "../src/content/guides";

// Public info pages and guides: open without login in every language, one h1, no placeholders,
// no sideways scroll, canonical + hreflang, valid JSON-LD.

const pages = ["how-it-works", "for-agencies", "faq", "guides", ...GUIDES.map((g) => `guides/${g.slug}`)];

const headingsUz: Record<string, string> = {
  "how-it-works": "Sayohatga yolg'iz emas: uch qadam",
  "for-agencies": "Guruhingizni to'ldirishga yordam beramiz",
  faq: "Ko'p beriladigan savollar",
  guides: "Qo'llanmalar",
  ...Object.fromEntries(GUIDES.map((g) => [`guides/${g.slug}`, g.text.uz.title])),
};

async function jsonLd(page: Page) {
  const blocks = await page.locator('script[type="application/ld+json"]').allTextContents();
  return blocks.flatMap((b) => {
    const v = JSON.parse(b) as unknown;
    return (Array.isArray(v) ? v : [v]) as { "@type": string; [k: string]: unknown }[];
  });
}

for (const locale of ["uz", "ru", "en"] as const) {
  for (const p of pages) {
    test(`/${locale}/${p} renders its main heading`, async ({ page }) => {
      const res = await page.goto(`/${locale}/${p}`);
      expect(res?.status()).toBe(200);
      const h1 = page.getByRole("heading", { level: 1 });
      await expect(h1).toHaveCount(1);
      if (locale === "uz") await expect(h1).toHaveText(headingsUz[p]);
      const text = await page.locator("main").innerText();
      expect(text).not.toMatch(/undefined|\[object|\{app\}|\{country\}|\{date\}|pages\.\w+/);
      expect(
        await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth),
      ).toBeLessThanOrEqual(0);

      await expect(page.locator('link[rel="canonical"]')).toHaveAttribute(
        "href",
        new RegExp(`/${locale}/${p}$`),
      );
      for (const l of ["uz", "ru", "en", "x-default"])
        await expect(page.locator(`link[rel="alternate"][hreflang="${l}"]`)).toHaveCount(1);

      const types = (await jsonLd(page)).map((x) => x["@type"]);
      expect(types).toContain("BreadcrumbList");
      if (p === "faq") expect(types).toContain("FAQPage");
      if (p.startsWith("guides/")) expect(types).toContain("Article");
    });
  }
}

test("FAQ structured data has the same questions as the page", async ({ page }) => {
  await page.goto("/uz/faq");
  const faq = (await jsonLd(page)).find((x) => x["@type"] === "FAQPage") as unknown as {
    mainEntity: { name: string }[];
  };
  const visible = await page.locator("main section h2").allTextContents();
  for (const q of faq.mainEntity) expect(visible).toContain(q.name);
  expect(faq.mainEntity.length).toBeGreaterThanOrEqual(10);
});

test("landing has Organization and WebSite data and links to the info pages", async ({ page }) => {
  await page.goto("/uz");
  const types = (await jsonLd(page)).map((x) => x["@type"]);
  expect(types).toEqual(expect.arrayContaining(["Organization", "WebSite"]));
  for (const [name, path] of [
    ["Qanday ishlaydi", "how-it-works"],
    ["Agentliklar uchun", "for-agencies"],
    ["Savol-javob", "faq"],
    ["Qo'llanmalar", "guides"],
  ] as const) {
    await page.goto("/uz");
    await page.getByRole("contentinfo").getByRole("link", { name, exact: true }).click();
    await expect(page).toHaveURL(new RegExp(`/uz/${path}$`));
  }
});

test("guides index links to every guide; unknown guide is a 404", async ({ page }) => {
  await page.goto("/uz/guides");
  for (const g of GUIDES)
    await expect(page.getByRole("link", { name: new RegExp(g.text.uz.title) })).toBeVisible();
  await page.goto("/uz/guides/no-such-guide");
  await expect(page.getByText("Sahifa topilmadi")).toBeVisible();
});

test("for-agencies leads to agency registration", async ({ page }) => {
  await page.goto("/uz/for-agencies");
  await expect(
    page.getByRole("link", { name: "Agentlik sifatida ro'yxatdan o'tish" }).first(),
  ).toHaveAttribute("href", "/uz/agency/register");
});

test("destination page links preparation guides and carries breadcrumbs", async ({ page }) => {
  await page.goto("/uz/destinations/GE");
  await expect(page.getByRole("heading", { name: "Safarga tayyorgarlik" })).toBeVisible();
  await expect(page.getByRole("link", { name: /Birinchi marta chet elga/ })).toBeVisible();
  expect((await jsonLd(page)).map((x) => x["@type"])).toContain("BreadcrumbList");
});

test("visa and price pages have their own canonical and title", async ({ page }) => {
  await page.goto("/uz/visa?f=free");
  await expect(page.locator('link[rel="canonical"]')).toHaveAttribute("href", /\/uz\/visa$/);
  await expect(page).toHaveTitle(/viza/i);
  await page.goto("/ru/price/GE?room=double");
  await expect(page.locator('link[rel="canonical"]')).toHaveAttribute("href", /\/ru\/price\/GE$/);
  await expect(page).toHaveTitle(/Грузия/);
});
