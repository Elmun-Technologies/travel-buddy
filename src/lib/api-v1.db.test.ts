// /api/v1 route handlers against a real Postgres (runs when DATABASE_URL is set, e.g. CI / local docker).
import { createHmac } from "node:crypto";
import { eq, inArray } from "drizzle-orm";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import * as signIn from "@/app/api/v1/auth/telegram/route";
import * as signOut from "@/app/api/v1/auth/token/route";
import * as destination from "@/app/api/v1/destinations/[country]/route";
import * as feed from "@/app/api/v1/feed/route";
import * as me from "@/app/api/v1/me/route";
import * as join from "@/app/api/v1/trips/[id]/join/route";
import * as tripRoute from "@/app/api/v1/trips/[id]/route";
import * as unknown from "@/app/api/v1/[...path]/route";
import { blocks, trips, users } from "@/db/schema";
import { getDb } from "@/lib/db";
import { loginWithTelegram, verifyPhoneFromTelegram } from "@/modules/auth/service";
import { issueApiToken } from "@/modules/auth/tokens";
import { saveProfile } from "@/modules/profiles/service";
import { createTrip } from "@/modules/trips/service";

const run = !!process.env.DATABASE_URL;
const BOT = "123456:TEST_V1_TOKEN";
const base = Math.floor(Math.random() * 1e9) + 5e9;
const created: string[] = [];
const URL0 = "http://localhost/api/v1";

// A month nobody else's test uses, so the feed holds only this file's trips.
const day = (n: number) => new Date(Date.now() + n * 86_400_000).toISOString().slice(0, 10);
const MONTH = day(300).slice(0, 7);
const inMonth = (d: number) => `${MONTH}-${String(d).padStart(2, "0")}`;

type U = { id: string; token: string };

async function newUser(
  n: number,
  opts: { gender?: "female" | "male"; phone?: boolean; profile?: boolean } = {},
) {
  const res = await loginWithTelegram({ id: base + n, first_name: `V${n}` }, "uz");
  if (!res.ok) throw new Error("login failed");
  created.push(res.userId);
  if (opts.profile !== false)
    await saveProfile(res.userId, {
      displayName: `TEST v1 ${n}`,
      birthDate: "1997-05-01",
      gender: opts.gender ?? "male",
      showGender: false,
      city: null,
      country: "UZ",
      languages: ["uz"],
      travelStyles: [],
      interests: [],
      bio: null,
    });
  if (opts.phone !== false) await verifyPhoneFromTelegram(base + n, `+99891${String(base + n).slice(-7)}`);
  const { token } = await issueApiToken(res.userId, { client: "test" });
  return { id: res.userId, token } satisfies U;
}

async function newTrip(owner: string, d: number, extra: { womenOnly?: boolean } = {}) {
  const res = await createTrip(owner, {
    title: `TEST v1 trip ${d}`,
    destinationCountry: "MV",
    destinationCity: null,
    startDate: inMonth(d),
    endDate: inMonth(d + 3),
    dateFlexDays: 0,
    budgetMin: null,
    budgetMax: null,
    currency: "USD",
    travelStyles: [],
    groupSizeMax: 6,
    ageMin: null,
    ageMax: null,
    womenOnly: !!extra.womenOnly,
    accommodationPref: "any",
    description: null,
    datePrecision: "exact",
  });
  if (!res.ok) throw new Error(res.error);
  return res.id;
}

const auth = (u?: U): HeadersInit => (u ? { authorization: `Bearer ${u.token}` } : {});
const get = (path: string, u?: U) => new Request(`${URL0}${path}`, { headers: auth(u) });
const post = (path: string, body: unknown, u?: U) =>
  new Request(`${URL0}${path}`, {
    method: "POST",
    headers: { ...auth(u), "content-type": "application/json" },
    body: JSON.stringify(body),
  });
const ctx = <T extends object>(p: T) => ({ params: Promise.resolve(p) });

// Test-only loose reading of response bodies (the shapes are asserted below).
// eslint-disable-next-line @typescript-eslint/no-explicit-any
type Loose = any;
async function body(res: Response) {
  return (await res.json()) as {
    data?: Loose;
    error?: { code: string; fields?: Record<string, string[]> };
    [k: string]: Loose;
  };
}
const getTrip = (id: string, u?: U) => tripRoute.GET(get(`/trips/${id}`, u), ctx({ id }));
const joinTrip = (id: string, u: U, payload: unknown = {}) =>
  join.POST(post(`/trips/${id}/join`, payload, u), ctx({ id }));
const feedIds = async (q: string, u?: U) => {
  const r = await body(await feed.GET(get(`/feed?${q}`, u), undefined));
  return { ids: (r.data as { id: string }[]).map((t) => t.id), next: r.nextCursor as string | null };
};

describe.runIf(run)("api v1 (db)", () => {
  let owner: U, woman: U, man: U, noPhone: U, noProfile: U, blocker: U;
  let open: string, womenTrip: string, hidden: string, unlisted: string, blockedTrip: string;
  const later: string[] = [];

  beforeAll(async () => {
    owner = await newUser(1, { gender: "female" });
    woman = await newUser(2, { gender: "female" });
    man = await newUser(3);
    noPhone = await newUser(4, { phone: false });
    noProfile = await newUser(5, { profile: false });
    blocker = await newUser(6);
    open = await newTrip(owner.id, 2);
    womenTrip = await newTrip(owner.id, 3, { womenOnly: true });
    hidden = await newTrip(owner.id, 4);
    unlisted = await newTrip(owner.id, 5);
    blockedTrip = await newTrip(blocker.id, 6);
    for (const d of [7, 8, 9, 10, 11]) later.push(await newTrip(owner.id, d));
    const db = getDb();
    await db.update(trips).set({ status: "hidden" }).where(eq(trips.id, hidden));
    await db.update(trips).set({ visibility: "unlisted" }).where(eq(trips.id, unlisted));
    await db.insert(blocks).values({ blockerId: blocker.id, blockedId: man.id });
  });

  afterAll(async () => {
    const db = getDb();
    await db.delete(trips).where(inArray(trips.ownerUserId, created));
    await db.delete(users).where(inArray(users.id, created));
  });

  describe("auth", () => {
    it("401 with the JSON error shape and no CORS headers when the token is missing or wrong", async () => {
      for (const res of [
        await me.GET(get("/me"), undefined),
        await me.GET(new Request(`${URL0}/me`, { headers: { authorization: "Bearer nope" } }), undefined),
        await me.GET(new Request(`${URL0}/me`, { headers: { authorization: "Basic abc" } }), undefined),
      ]) {
        expect(res.status).toBe(401);
        expect(res.headers.get("www-authenticate")).toContain("Bearer");
        expect(res.headers.get("access-control-allow-origin")).toBeNull();
        expect(await body(res)).toEqual({ error: { code: "unauthorized" } });
      }
    });

    it("a wrong token on a public endpoint is still 401, not a silent anonymous view", async () => {
      const res = await feed.GET(
        new Request(`${URL0}/feed`, { headers: { authorization: "Bearer x" } }),
        undefined,
      );
      expect(res.status).toBe(401);
    });

    it("GET /me returns account flags and the own profile", async () => {
      const res = await me.GET(get("/me", woman), undefined);
      expect(res.status).toBe(200);
      const { data } = await body(res);
      expect(data).toMatchObject({ id: woman.id, phoneVerified: true, telegramLinked: true });
      expect(data.profile).toMatchObject({ displayName: "TEST v1 2", gender: "female" });
      const none = await body(await me.GET(get("/me", noProfile), undefined));
      expect(none.data.profile).toBeNull();
    });

    describe("POST /auth/telegram", () => {
      const prev = process.env.TELEGRAM_BOT_TOKEN;
      beforeAll(() => {
        process.env.TELEGRAM_BOT_TOKEN = BOT;
      });
      afterAll(() => {
        process.env.TELEGRAM_BOT_TOKEN = prev;
      });
      const signInit = (fields: Record<string, string>) => {
        const check = Object.entries(fields)
          .map(([k, v]) => `${k}=${v}`)
          .sort()
          .join("\n");
        const secret = createHmac("sha256", "WebAppData").update(BOT).digest();
        return new URLSearchParams({
          ...fields,
          hash: createHmac("sha256", secret).update(check).digest("hex"),
        }).toString();
      };
      const login = (payload: unknown) => signIn.POST(post("/auth/telegram", payload), undefined);

      it("a verified Mini App initData gets a token that works, and signing out kills it", async () => {
        const initData = signInit({
          auth_date: String(Math.floor(Date.now() / 1000) - 5),
          user: JSON.stringify({ id: base + 1, first_name: "V1" }),
        });
        const res = await login({ initData, client: "ios" });
        expect(res.status).toBe(201);
        const { data } = await body(res);
        expect(data).toMatchObject({
          tokenType: "Bearer",
          user: { id: owner.id, isNew: false, hasProfile: true },
        });
        const u = { id: owner.id, token: data.token as string };
        expect((await me.GET(get("/me", u), undefined)).status).toBe(200);
        const out = await signOut.DELETE(
          new Request(`${URL0}/auth/token`, { method: "DELETE", headers: auth(u) }),
          undefined,
        );
        expect(out.status).toBe(200);
        expect((await me.GET(get("/me", u), undefined)).status).toBe(401);
      });

      it("rejects a bad signature, a stale initData and a body with both or neither proofs", async () => {
        const good = signInit({
          auth_date: String(Math.floor(Date.now() / 1000)),
          user: JSON.stringify({ id: 1 }),
        });
        expect((await login({ initData: good.replace(/hash=[0-9a-f]/, "hash=z") })).status).toBe(401);
        const stale = signInit({
          auth_date: String(Math.floor(Date.now() / 1000) - 2 * 86_400),
          user: JSON.stringify({ id: 1 }),
        });
        expect((await login({ initData: stale })).status).toBe(401);
        expect((await login({})).status).toBe(422);
        expect((await login({ initData: good, widget: { id: "1" } })).status).toBe(422);
        const notJson = await signIn.POST(
          new Request(`${URL0}/auth/telegram`, {
            method: "POST",
            headers: { "content-type": "text/plain" },
            body: "x",
          }),
          undefined,
        );
        expect(notJson.status).toBe(415);
      });
    });
  });

  describe("feed", () => {
    it("lists public open trips only: no hidden, no unlisted, no blocked owner for that viewer", async () => {
      const q = `country=MV&month=${MONTH}&limit=50`;
      const anon = await feedIds(q);
      expect(anon.ids).toContain(open);
      expect(anon.ids).toContain(womenTrip); // visible to all; joining is what's restricted (as on the web)
      expect(anon.ids).toContain(blockedTrip);
      expect(anon.ids).not.toContain(hidden);
      expect(anon.ids).not.toContain(unlisted);
      expect((await feedIds(q, man)).ids).not.toContain(blockedTrip); // man was blocked by its owner
      expect((await feedIds(q, blocker)).ids).toContain(open);
    });

    it("pages with a cursor: soonest first, no repeats, nothing skipped", async () => {
      const q = `country=MV&month=${MONTH}&limit=3`;
      const seen: string[] = [];
      let cursor: string | null = null;
      for (let i = 0; i < 10; i++) {
        const page: { ids: string[]; next: string | null } = await feedIds(
          cursor ? `${q}&cursor=${cursor}` : q,
        );
        seen.push(...page.ids);
        cursor = page.next;
        if (!cursor) break;
      }
      const all = (await feedIds(`country=MV&month=${MONTH}&limit=50`)).ids;
      expect(seen).toEqual(all);
      expect(new Set(seen).size).toBe(seen.length);
      expect(seen).toEqual(expect.arrayContaining([open, womenTrip, blockedTrip, ...later]));
    });

    it("rejects a tampered cursor and a bad limit", async () => {
      expect((await feed.GET(get("/feed?cursor=abc"), undefined)).status).toBe(400);
      const forged = Buffer.from(JSON.stringify({ s: "2030-01-01", c: "x", i: "y" })).toString("base64url");
      expect((await feed.GET(get(`/feed?cursor=${forged}`), undefined)).status).toBe(400);
      expect((await feed.GET(get("/feed?limit=500"), undefined)).status).toBe(400);
    });

    it("cards expose the public fields only", async () => {
      const r = await body(await feed.GET(get(`/feed?country=MV&month=${MONTH}`), undefined));
      const card = (r.data as Record<string, unknown>[]).find((t) => t.id === open)!;
      expect(card).toMatchObject({
        country: "MV",
        approvedCount: 1,
        spotsLeft: 5,
        organizer: { id: owner.id },
      });
      expect(card).not.toHaveProperty("tgChatId");
      expect(card).not.toHaveProperty("tgLinkCode");
    });
  });

  describe("trip", () => {
    it("hidden: 404 for others, visible to the owner; unknown and malformed ids are 404", async () => {
      expect((await getTrip(hidden, man)).status).toBe(404);
      expect((await getTrip(hidden)).status).toBe(404);
      expect((await getTrip(hidden, owner)).status).toBe(200);
      expect((await getTrip("00000000-0000-4000-8000-000000000000", man)).status).toBe(404);
      expect((await getTrip("nope", man)).status).toBe(404);
    });

    it("unlisted trips open by direct id, as a shared web link does", async () => {
      expect((await getTrip(unlisted, man)).status).toBe(200);
    });

    it("blocks hide the trip both ways", async () => {
      expect((await getTrip(blockedTrip, man)).status).toBe(404);
      const bTrip = await newTrip(man.id, 12);
      expect((await getTrip(bTrip, blocker)).status).toBe(404);
      expect((await getTrip(blockedTrip, woman)).status).toBe(200);
    });

    it("tells the viewer why joining would be refused, with the web's codes", async () => {
      const deniedFor = async (id: string, u: U) => (await body(await getTrip(id, u))).data.viewer;
      expect(await deniedFor(womenTrip, man)).toMatchObject({ canJoin: false, denied: "women_only" });
      expect(await deniedFor(womenTrip, woman)).toMatchObject({ canJoin: true, denied: null });
      expect(await deniedFor(open, noPhone)).toMatchObject({ denied: "phone_required" });
      expect(await deniedFor(open, noProfile)).toMatchObject({ denied: "profile_required" });
      expect(await deniedFor(open, owner)).toMatchObject({
        denied: "own_trip",
        membership: { role: "organizer" },
      });
      expect((await body(await getTrip(open))).data.viewer).toBeNull();
    });
  });

  describe("join", () => {
    it("requires a token", async () => {
      const res = await join.POST(post(`/trips/${open}/join`, {}), ctx({ id: open }));
      expect(res.status).toBe(401);
    });

    it("enforces women-only, phone and profile rules server-side", async () => {
      expect(await body(await joinTrip(womenTrip, man))).toEqual({ error: { code: "women_only" } });
      expect((await joinTrip(womenTrip, man)).status).toBe(409);
      expect((await body(await joinTrip(open, noPhone))).error?.code).toBe("phone_required");
      expect((await body(await joinTrip(open, noProfile))).error?.code).toBe("profile_required");
    });

    it("hidden and blocked trips are 404, never a hint that they exist", async () => {
      expect((await joinTrip(hidden, woman)).status).toBe(404);
      expect((await joinTrip(blockedTrip, man)).status).toBe(404);
    });

    it("a valid request is 201 once, then 409 already; the trip now shows the membership", async () => {
      const res = await joinTrip(womenTrip, woman, { message: "Salom!" });
      expect(res.status).toBe(201);
      expect(await body(res)).toEqual({ data: { status: "requested" } });
      expect((await body(await joinTrip(womenTrip, woman))).error?.code).toBe("already");
      expect((await body(await getTrip(womenTrip, woman))).data.viewer).toMatchObject({
        membership: { status: "requested" },
        denied: "already",
      });
    });

    it("validates the body", async () => {
      const res = await joinTrip(open, woman, { message: "x".repeat(501) });
      expect(res.status).toBe(422);
      expect((await body(res)).error?.fields?.message).toBeDefined();
    });
  });

  describe("destinations", () => {
    it("returns the country's forming groups with block rules; unknown country is 404", async () => {
      const res = await destination.GET(get("/destinations/mv"), ctx({ country: "mv" }));
      expect(res.status).toBe(200);
      const { data } = await body(res);
      expect(data.country).toBe("MV");
      expect((data.trips as { id: string }[]).map((t) => t.id)).toContain(open);
      const forMan = await body(await destination.GET(get("/destinations/MV", man), ctx({ country: "MV" })));
      expect((forMan.data.trips as { id: string }[]).map((t) => t.id)).not.toContain(blockedTrip);
      expect((await destination.GET(get("/destinations/zz"), ctx({ country: "zz" }))).status).toBe(404);
    });
  });

  it("unknown v1 paths answer JSON 404", async () => {
    const res = await unknown.GET();
    expect(res.status).toBe(404);
    expect(await body(res)).toEqual({ error: { code: "not_found" } });
  });
});
