import { describe, expect, it } from "vitest";
import { looksLikeUmrah } from "./umrah";

const sa = (over: Partial<Parameters<typeof looksLikeUmrah>[0]> = {}) => ({
  destinationCountry: "SA",
  destinationCity: null,
  title: "Saudiya 7 kun",
  description: null,
  ...over,
});

describe("looksLikeUmrah", () => {
  it.each([
    sa({ destinationCity: "Makkah" }),
    sa({ destinationCity: "Madinah" }),
    sa({ destinationCity: "Mecca" }),
    sa({ destinationCity: "Мекка" }),
    sa({ title: "Ramazon umrasi 2027" }),
    sa({ title: "Umrah package 10 days" }),
    sa({ description: "Ziyorat va umra, hammasi kirgan" }),
    sa({ description: "Хадж и умра, всё включено" }),
    sa({ title: "Hajj 2027" }),
    sa({ description: "رحلة عمرة" }),
  ])("pilgrimage to Saudi Arabia: %o", (p) => expect(looksLikeUmrah(p)).toBe(true));

  it.each([
    sa(), // Saudi tourism is not umrah
    sa({ destinationCity: "Riyadh", title: "AlUla va Riyod" }),
    sa({ description: "حجز الفندق" }), // "hotel booking" in Arabic, not hajj
    { destinationCountry: "TR", destinationCity: null, title: "Istanbul umra yo'lida", description: null },
    { destinationCountry: "UZ", destinationCity: "Buxoro", title: "Ziyorat turizmi", description: null },
  ])("not umrah: %o", (p) => expect(looksLikeUmrah(p)).toBe(false));
});
