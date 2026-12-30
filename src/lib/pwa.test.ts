import { describe, expect, it } from "vitest";
import { hintAllowed } from "./pwa-client";
import { swSource } from "./sw-source";

const DAY = 86_400_000;

describe("install hint", () => {
  it("shows at most once a week", () => {
    const now = Date.UTC(2026, 11, 16);
    expect(hintAllowed(7, now, 0)).toBe(true);
    expect(hintAllowed(7, now, now - 6 * DAY)).toBe(false);
    expect(hintAllowed(7, now, now - 7 * DAY)).toBe(true);
    expect(hintAllowed(7, now, now + DAY)).toBe(true); // clock moved back: do not block forever
  });
});

describe("service worker source", () => {
  const src = swSource({
    version: "sha-1</script>",
    locales: ["uz", "ru", "en"],
    iconDir: "/brand/tmp",
    icons: ["/brand/tmp/icon-192.png"],
  });

  it("is valid JavaScript with a versioned cache", () => {
    expect(() => new Function(src)).not.toThrow();
    expect(src).toContain('"sd-shell-" + "sha-1\\u003c/script>"');
  });

  it("never handles API, auth or live streams", () => {
    expect(src).toContain('url.pathname.startsWith("/api/")');
    expect(src).toContain("text/event-stream");
    expect(src).toContain('req.method !== "GET"');
  });
});
