// Integration test against a real Postgres (runs when DATABASE_URL is set).
import { eq, inArray } from "drizzle-orm";
import { afterAll, describe, expect, it } from "vitest";
import { users } from "@/db/schema";
import { getDb } from "@/lib/db";
import { loginWithGoogle, loginWithTelegram } from "@/modules/auth/service";
import type { ProfileInput } from "@/modules/profiles/schema";
import { saveProfile } from "@/modules/profiles/service";
import { getFirstSource } from "@/modules/users/service";
import { signupsBySource } from "./sources";

const run = !!process.env.DATABASE_URL;
const base = Math.floor(Math.random() * 1e9) + 1.3e10;
const created: string[] = [];
// A code unique to this run, so other tests' accounts do not change the counts.
const SRC = `src_ig_t${base}`;

const profile: ProfileInput = {
  displayName: "TEST source",
  birthDate: "1995-05-05",
  gender: "male",
  showGender: false,
  city: null,
  country: "UZ",
  languages: ["uz"],
  travelStyles: [],
  interests: [],
  bio: null,
};

describe.runIf(run)("first-touch source (db)", () => {
  afterAll(async () => {
    await getDb().delete(users).where(inArray(users.id, created));
  });

  it("is saved once at sign-up and never overwritten", async () => {
    const a = await loginWithTelegram({ id: base }, "uz", SRC);
    if (!a.ok) throw new Error("login");
    created.push(a.userId);
    expect(a.isNew).toBe(true);
    expect(await getFirstSource(a.userId)).toBe(SRC);
    // a later login with another source keeps the first one
    const again = await loginWithTelegram({ id: base }, "uz", "src_seo_landing");
    expect(again.ok && again.userId === a.userId && !again.isNew).toBe(true);
    expect(await getFirstSource(a.userId)).toBe(SRC);
  });

  it("drops anything outside the allow-list and stores null for direct sign-ups", async () => {
    const bad = await loginWithGoogle(`g${base}`, null, "uz", "src_ig_x'); drop table users;--");
    const direct = await loginWithTelegram({ id: base + 1 }, "uz");
    if (!bad.ok || !direct.ok) throw new Error("login");
    created.push(bad.userId, direct.userId);
    const rows = await getDb()
      .select({ s: users.firstSource })
      .from(users)
      .where(inArray(users.id, [bad.userId, direct.userId]));
    expect(rows.map((r) => r.s)).toEqual([null, null]);
  });

  it("counts sign-ups and completed profiles per source", async () => {
    const b = await loginWithTelegram({ id: base + 2 }, "uz", SRC);
    if (!b.ok) throw new Error("login");
    created.push(b.userId);
    const first = await saveProfile(b.userId, profile);
    const edit = await saveProfile(b.userId, { ...profile, displayName: "TEST source 2" });
    expect([first.created, edit.created]).toEqual([true, false]);

    const week = await signupsBySource(7);
    expect(week.find((r) => r.source === SRC)).toEqual({
      source: SRC,
      channel: "ig",
      signups: 2,
      profiles: 1,
    });
    expect(week.find((r) => r.source === "direct")?.channel).toBe("direct");

    // pushed out of the window: an account older than 7 days is not in the week, but in 30 days
    await getDb()
      .update(users)
      .set({ createdAt: new Date(Date.now() - 10 * 86_400_000) })
      .where(eq(users.id, b.userId));
    expect((await signupsBySource(7)).find((r) => r.source === SRC)?.signups).toBe(1);
    expect((await signupsBySource(30)).find((r) => r.source === SRC)).toMatchObject({
      signups: 2,
      profiles: 1,
    });
  });
});
