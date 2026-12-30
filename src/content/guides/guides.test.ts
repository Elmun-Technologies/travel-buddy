import { describe, expect, it } from "vitest";
import { existsSync } from "node:fs";
import path from "node:path";
import { routing } from "@/i18n/routing";
import { COUNTRIES } from "@/lib/catalog";
import { GUIDES, getGuide, guidesForCountry, sourceDate, type GuideText } from ".";

const ISO = /^\d{4}-\d{2}-\d{2}$/;
const SLUG = /^[a-z0-9]+(-[a-z0-9]+)*$/;

const strings = (t: GuideText): string[] => [
  t.title,
  t.description,
  t.lead,
  t.cta.title,
  t.cta.text,
  t.cta.label,
  ...t.sections.flatMap((s) => [
    s.h,
    ...s.p,
    ...(s.list ?? []),
    ...(s.facts ?? []).flatMap((f) => [f.text, f.source]),
  ]),
];

describe("guides content", () => {
  it("has five guides with unique, URL-safe slugs", () => {
    expect(GUIDES).toHaveLength(5);
    const slugs = GUIDES.map((g) => g.slug);
    expect(new Set(slugs).size).toBe(slugs.length);
    for (const s of slugs) expect(s).toMatch(SLUG);
  });

  for (const g of GUIDES) {
    describe(g.slug, () => {
      it("has text in every locale and no empty field", () => {
        for (const l of routing.locales) {
          const t = g.text[l];
          expect(t, l).toBeDefined();
          expect(t.sections.length, l).toBeGreaterThanOrEqual(3);
          for (const s of strings(t)) expect(s.trim(), `${l}: "${s}"`).not.toBe("");
          for (const s of t.sections) expect(s.p.length, `${l}: ${s.h}`).toBeGreaterThan(0);
          expect(t.description.length, `${l} description`).toBeLessThanOrEqual(170);
        }
      });

      it("has the same sections, lists and facts (source and date) in every locale", () => {
        const shape = (t: GuideText) =>
          t.sections.map((s) => ({
            p: s.p.length,
            list: s.list?.length ?? 0,
            facts: (s.facts ?? []).map((f) => `${f.source} ${f.date}`),
          }));
        expect(shape(g.text.ru)).toEqual(shape(g.text.uz));
        expect(shape(g.text.en)).toEqual(shape(g.text.uz));
      });

      it("dates every fact and the guide itself", () => {
        expect(g.published).toMatch(ISO);
        expect(g.updated).toMatch(ISO);
        expect(g.updated >= g.published).toBe(true);
        for (const s of g.text.uz.sections) for (const f of s.facts ?? []) expect(f.date).toMatch(ISO);
      });

      it("makes no guarantee or 'first in Uzbekistan' claims", () => {
        const all = routing.locales.flatMap((l) => strings(g.text[l])).join(" ");
        expect(all).not.toMatch(
          /kafolatlaymiz|гарантируем|we guarantee|birinchi bo'lib|первые в Узбекистане|first in Uzbekistan/i,
        );
      });

      it("links only to existing guides, countries and a real share picture", () => {
        for (const r of g.related) expect(getGuide(r), r).not.toBeNull();
        expect(g.related).not.toContain(g.slug);
        for (const c of g.destinations) expect(COUNTRIES).toContain(c);
        expect(existsSync(path.join(process.cwd(), "public", "og", "photos", g.image.file))).toBe(true);
      });
    });
  }
});

describe("helpers", () => {
  it("guidesForCountry returns two distinct guides for any country", () => {
    for (const c of COUNTRIES) {
      const list = guidesForCountry(c);
      expect(list).toHaveLength(2);
      expect(new Set(list.map((g) => g.slug)).size).toBe(2);
    }
    expect(guidesForCountry("SA")[0].slug).toBe("umra-litsenziyasini-tekshirish");
  });

  it("sourceDate shows dates like the sources do", () => {
    expect(sourceDate("2024-03-28")).toBe("28.03.2024");
  });
});
