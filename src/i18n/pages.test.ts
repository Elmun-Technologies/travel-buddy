import { expect, it } from "vitest";
import en from "../../messages/pages/en.json";
import ru from "../../messages/pages/ru.json";
import uz from "../../messages/pages/uz.json";

const shape = (o: unknown, p = ""): string[] =>
  Array.isArray(o)
    ? [`${p}[${o.length}]`, ...o.flatMap((v, i) => shape(v, `${p}[${i}]`))]
    : o && typeof o === "object"
      ? Object.entries(o).flatMap(([k, v]) => shape(v, `${p}.${k}`))
      : [p];

const placeholders = (s: string) => [...s.matchAll(/\{(\w+)\}/g)].map((m) => m[1]).sort();

it("public page texts have the same structure in uz, ru and en", () => {
  expect(shape(ru)).toEqual(shape(uz));
  expect(shape(en)).toEqual(shape(uz));
});

it("no public page text is empty and every locale uses the same {placeholders}", () => {
  const flat = (o: unknown, p = ""): [string, string][] =>
    o && typeof o === "object"
      ? Object.entries(o).flatMap(([k, v]) => flat(v, `${p}.${k}`))
      : [[p, String(o)]];
  const base = new Map(flat(uz));
  for (const d of [uz, ru, en]) {
    for (const [k, v] of flat(d)) {
      expect(v.trim(), k).not.toBe("");
      expect(placeholders(v), k).toEqual(placeholders(base.get(k)!));
      for (const name of placeholders(v))
        expect(["app", "country", "dates", "date", "source"]).toContain(name);
    }
  }
});

it("the FAQ has 10–14 questions", () => {
  expect(uz.faq.items.length).toBeGreaterThanOrEqual(10);
  expect(uz.faq.items.length).toBeLessThanOrEqual(14);
});
