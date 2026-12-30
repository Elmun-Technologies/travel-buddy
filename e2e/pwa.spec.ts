import { expect, test } from "@playwright/test";

// Installable web app: manifest, service worker script, offline page. Source attribution links.

test("manifest is served with the app's name, entry and icons", async ({ request }) => {
  const res = await request.get("/manifest.webmanifest");
  expect(res.ok()).toBe(true);
  const m = await res.json();
  expect(m.name).toBeTruthy();
  expect(m.start_url).toMatch(/^\/uz\/home/);
  expect(m.display).toBe("standalone");
  expect(m.theme_color).toMatch(/^#[0-9a-f]{6}$/i);
  expect(m.background_color).toMatch(/^#[0-9a-f]{6}$/i);
  const purposes = (m.icons as { purpose: string; sizes: string; src: string }[]).map(
    (i) => `${i.purpose}:${i.sizes}`,
  );
  expect(purposes).toEqual(expect.arrayContaining(["any:192x192", "any:512x512", "maskable:512x512"]));
  for (const icon of m.icons)
    expect((await request.get(icon.src)).headers()["content-type"]).toContain("image/png");
});

test("pages link the manifest", async ({ page }) => {
  await page.goto("/uz");
  await expect(page.locator('link[rel="manifest"]')).toHaveAttribute("href", /manifest\.webmanifest/);
});

test("service worker script is served fresh from the root", async ({ request }) => {
  const res = await request.get("/sw.js");
  expect(res.ok()).toBe(true);
  expect(res.headers()["content-type"]).toContain("javascript");
  expect(res.headers()["cache-control"]).toContain("no-cache");
  expect(await res.text()).toContain("sd-shell-");
});

for (const [locale, title] of [
  ["uz", "Internet yo'q"],
  ["ru", "Нет интернета"],
  ["en", "No internet"],
] as const) {
  test(`offline page renders in ${locale}`, async ({ page }) => {
    const res = await page.goto(`/${locale}/offline`);
    expect(res?.status()).toBe(200);
    await expect(page.getByRole("heading", { level: 1 })).toHaveText(title);
  });
}

test("bot links carry an allow-listed source code only", async ({ request }) => {
  const ok = await request.get("/api/bot?src=src_seo_landing_hero", { maxRedirects: 0 });
  expect(ok.headers().location).toBe("https://t.me/e2e_test_bot?start=src_seo_landing_hero");
  const bad = await request.get("/api/bot?src=src_evil_%3Cb%3E", { maxRedirects: 0 });
  expect(bad.headers().location).toBe("https://t.me/e2e_test_bot");
});

test("landing remembers the first source for 30 days", async ({ page, context }) => {
  await page.goto("/uz?src=src_ig_e2etest");
  const first = (await context.cookies()).find((c) => c.name === "tb_src");
  expect(first?.value).toMatch(/^src_ig_e2etest\.\d+$/);
  expect(first?.httpOnly).toBe(true);
  await page.goto("/uz?src=src_seo_other");
  expect((await context.cookies()).find((c) => c.name === "tb_src")?.value).toBe(first?.value);
  await expect(page.locator('a[href="/api/bot?src=src_seo_landing_hero"]').first()).toBeVisible();
});
