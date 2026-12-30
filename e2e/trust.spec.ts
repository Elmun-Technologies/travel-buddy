import { expect, type Page, test } from "@playwright/test";
import postgres from "postgres";
import { totp } from "../src/lib/totp";
import { onboard, signedLoginUrl } from "./helpers";

// Trust & compliance smoke: admin two-step sign-in (authenticator + recovery codes) and the umrah rule.
const ADMIN_2FA_TG = 7000000003; // in ADMIN_TELEGRAM_IDS (playwright.config.ts)
const dbUrl = process.env.DATABASE_URL;
const traveler = Math.floor(Math.random() * 1e9) + 3e9;

async function dropTestUsers() {
  if (!dbUrl) return;
  const sql = postgres(dbUrl, { max: 1, onnotice: () => {} });
  await sql`delete from users where id in (select user_id from auth_accounts where provider = 'telegram'
    and provider_user_id in (${String(ADMIN_2FA_TG)}, ${String(traveler)}))`;
  await sql.end();
}

test.describe("trust", () => {
  test.skip(!dbUrl, "needs DATABASE_URL");
  test.describe.configure({ mode: "serial" });
  test.beforeAll(dropTestUsers); // a previous run may have left an authenticator set up
  test.afterAll(dropTestUsers);

  async function signIn(page: Page) {
    await page.goto(signedLoginUrl(ADMIN_2FA_TG, "Ikki"));
    if (/welcome/.test(page.url())) await onboard(page, "Ikki");
  }

  test("admin sets up an authenticator; every new session needs a code; recovery codes work once", async ({
    browser,
  }) => {
    test.setTimeout(90_000);
    const first = await (await browser.newContext()).newPage();
    await signIn(first);
    await first.goto("/uz/admin");
    await expect(first.getByText("Ikki bosqichli kirish yoqilmagan")).toBeVisible();
    await first.getByRole("link", { name: "Autentifikatorni ulash" }).click();
    await expect(first).toHaveURL(/\/uz\/admin-2fa\?setup=1/);
    await first.waitForLoadState("networkidle");
    await first.getByRole("button", { name: "Autentifikatorni ulash" }).click();
    const secret = (await first.getByTestId("totp-secret").innerText()).replace(/\s/g, "");
    expect(secret).toMatch(/^[A-Z2-7]{32}$/);
    await first.getByLabel("6 xonali kod").fill(totp(secret));
    await first.getByRole("button", { name: "Tasdiqlash" }).click();
    // allInnerTexts() does not wait: wait for the list the confirm step renders, then read it.
    await expect(first.getByTestId("recovery-codes").locator("li")).toHaveCount(10);
    const codes = (await first.getByTestId("recovery-codes").locator("li").allInnerTexts()).map((c) =>
      c.trim(),
    );
    expect(codes).toHaveLength(10);
    await first.getByLabel("Kodlarni saqlab qo'ydim").check();
    await first.getByRole("button", { name: "Admin panelga o'tish" }).click();
    await expect(first).toHaveURL(/\/uz\/admin$/);
    await expect(first.getByText("Ikki bosqichli kirish yoqilgan")).toBeVisible();

    // a new sign-in: the panel and the admin API stay closed until a code is entered
    const second = await (await browser.newContext()).newPage();
    await signIn(second);
    await second.goto("/uz/admin/users");
    await expect(second).toHaveURL(/\/uz\/admin-2fa/);
    const origin = new URL(second.url()).origin;
    const api = await second.request.post("/api/admin", {
      headers: { origin, "content-type": "application/json" },
      data: { op: "visa.delete", destination: "LK" },
    });
    expect(api.status()).toBe(404);
    await second.waitForLoadState("networkidle");
    await second.getByRole("button", { name: "Telefon yo'qmi? Zaxira kod bilan kirish" }).click();
    await second.getByLabel("Zaxira kod").fill(codes[0]);
    await second.getByRole("button", { name: "Tasdiqlash" }).click();
    await expect(second).toHaveURL(/\/uz\/admin$/);

    // the same recovery code does not work twice
    const third = await (await browser.newContext()).newPage();
    await signIn(third);
    await third.goto("/uz/admin-2fa");
    await third.waitForLoadState("networkidle");
    await third.getByRole("button", { name: "Telefon yo'qmi? Zaxira kod bilan kirish" }).click();
    await third.getByLabel("Zaxira kod").fill(codes[0]);
    await third.getByRole("button", { name: "Tasdiqlash" }).click();
    await expect(third.getByText("Kod noto'g'ri yoki eskirgan")).toBeVisible();

    // the audit log shows the set-up and the recovery code
    await second.goto("/uz/admin/audit");
    await expect(second.getByText("mfa.enrol").first()).toBeVisible();
    await expect(second.getByText("mfa.recovery").first()).toBeVisible();
  });

  test("a traveler can't open an umrah group: pointed to licensed agency tours", async ({ browser }) => {
    test.setTimeout(60_000);
    const page = await (await browser.newContext()).newPage();
    await page.goto(signedLoginUrl(traveler, "Ziyorat"));
    await onboard(page, "Ziyorat");
    const res = await page.request.post("/api/trips", {
      headers: { origin: new URL(page.url()).origin, "content-type": "application/json" },
      data: { locale: "uz", country: "SA", city: "Makkah", when: "next_month", size: 5, band: "any" },
    });
    expect(res.status()).toBe(409);
    expect(await res.json()).toEqual({ error: "umrah_agency_only" });
  });
});
