import { describe, expect, it } from "vitest";
import {
  botStartLink,
  formatSourceCookie,
  miniAppLink,
  nextSourceCookie,
  parseSource,
  parseStartParam,
  readSourceCookie,
  seoSourceForPath,
  sourceChannel,
  sourceCode,
  sourceProps,
  startParam,
} from "./source";

const DAY = 86_400_000;
const now = new Date("2026-12-16T12:00:00Z");

describe("source codes", () => {
  it("accepts only the allow-listed shape", () => {
    for (const ok of [
      "src_ig_0208a",
      "src_seo_landing_hero",
      "src_web_login",
      "src_tg_group",
      "src_ref_share",
    ])
      expect(parseSource(ok)).toBe(ok);
    for (const bad of [
      "src_instagram", // legacy, no channel
      "src_fb_x", // unknown channel
      "src_ig_", // empty name
      "src_ig_ABC", // upper case
      "src_ig_a-b", // dash
      "src_ig_<script>",
      "src_ig_x' or 1=1--",
      `src_ig_${"a".repeat(41)}`, // name over 40
      " src_ig_x",
      "src_ig_x\n",
      null,
      undefined,
      42,
      {},
    ])
      expect(parseSource(bad)).toBeNull();
    expect(parseSource(`src_ig_${"a".repeat(40)}`)).not.toBeNull();
  });

  it("knows the channel and builds safe codes", () => {
    expect(sourceChannel("src_ig_0208a")).toBe("ig");
    expect(sourceChannel("nope")).toBeNull();
    expect(sourceCode("web", "Trip page!")).toBe("src_web_trip_page");
    expect(sourceCode("seo", "")).toBe("src_seo_unknown");
    expect(parseSource(sourceCode("ig", "x".repeat(80)))).not.toBeNull();
    expect(sourceProps(null)).toEqual({ source: "direct", source_channel: "direct" });
    expect(sourceProps("src_ref_share")).toEqual({ source: "src_ref_share", source_channel: "ref" });
  });

  it("tags organic landings on public pages only", () => {
    expect(seoSourceForPath("/uz")).toBe("src_seo_landing");
    expect(seoSourceForPath("/ru/destinations/ge")).toBe("src_seo_destinations");
    expect(seoSourceForPath("/en/t/ABC1234")).toBe("src_seo_trip");
    expect(seoSourceForPath("/uz/visa")).toBe("src_seo_visa");
    expect(seoSourceForPath("/uz/home")).toBeNull();
    expect(seoSourceForPath("/uz/admin")).toBeNull();
    expect(seoSourceForPath("/api/bot")).toBeNull();
  });
});

describe("first touch cookie (30 days)", () => {
  it("sets a cookie when there is none", () => {
    expect(nextSourceCookie(undefined, "src_ig_a", now)).toBe(formatSourceCookie("src_ig_a", now));
  });

  it("keeps an earlier touch inside 30 days", () => {
    const old = formatSourceCookie("src_ig_a", new Date(now.getTime() - 29 * DAY));
    expect(nextSourceCookie(old, "src_seo_landing", now)).toBeNull();
    expect(readSourceCookie(old, now)?.code).toBe("src_ig_a");
  });

  it("replaces a touch older than 30 days, a broken or a future one", () => {
    const old = formatSourceCookie("src_ig_a", new Date(now.getTime() - 31 * DAY));
    expect(readSourceCookie(old, now)).toBeNull();
    expect(nextSourceCookie(old, "src_seo_landing", now)).toBe(formatSourceCookie("src_seo_landing", now));
    expect(nextSourceCookie("garbage", "src_web_login", now)).toBe(formatSourceCookie("src_web_login", now));
    const future = formatSourceCookie("src_ig_a", new Date(now.getTime() + 5 * DAY));
    expect(readSourceCookie(future, now)).toBeNull();
    expect(readSourceCookie("src_bad_x.1797000000", now)).toBeNull();
  });

  it("never sets an invalid code", () => {
    expect(nextSourceCookie(undefined, "src_evil_<b>", now)).toBeNull();
    expect(nextSourceCookie(undefined, null, now)).toBeNull();
  });
});

describe("Telegram links", () => {
  it("bot and Mini App links carry the source", () => {
    expect(botStartLink("sd_bot", "src_seo_landing_hero")).toBe(
      "https://t.me/sd_bot?start=src_seo_landing_hero",
    );
    expect(botStartLink("sd_bot", "bad")).toBe("https://t.me/sd_bot");
    expect(miniAppLink("sd_bot", { trip: "ABC1234", source: "src_ref_share" })).toBe(
      "https://t.me/sd_bot?startapp=trip_ABC1234-src_ref_share",
    );
    expect(miniAppLink("sd_bot", { source: "src_ig_0208a" })).toBe(
      "https://t.me/sd_bot?startapp=src_ig_0208a",
    );
  });

  it("start parameter fits Telegram's limits", () => {
    const sp = startParam({ trip: "ABCDEFGH", source: `src_web_${"a".repeat(40)}` });
    expect(sp.length).toBeLessThanOrEqual(64);
    expect(sp).toMatch(/^[A-Za-z0-9_-]+$/);
  });

  it("parses what the Mini App was opened with", () => {
    expect(parseStartParam("trip_ABC1234")).toEqual({ trip: "ABC1234", source: null });
    expect(parseStartParam("trip_ABC1234-src_ref_share")).toEqual({
      trip: "ABC1234",
      source: "src_ref_share",
    });
    expect(parseStartParam("src_ig_0208a")).toEqual({ trip: null, source: "src_ig_0208a" });
    expect(parseStartParam("trip_ABC1234src_ig_x")).toEqual({ trip: null, source: null });
    expect(parseStartParam("src_instagram")).toEqual({ trip: null, source: null });
    expect(parseStartParam("trip_ABC1234-src_bad_x")).toEqual({ trip: "ABC1234", source: null });
    expect(parseStartParam(null)).toEqual({ trip: null, source: null });
  });
});
