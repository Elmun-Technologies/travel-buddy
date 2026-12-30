import { describe, expect, it } from "vitest";
import {
  absoluteUrl,
  article,
  breadcrumbs,
  faqPage,
  organization,
  serializeJsonLd,
  touristTrip,
  webSite,
} from "./jsonld";

const base = "https://example.uz";

describe("absoluteUrl", () => {
  it("joins base and path without double slashes", () => {
    expect(absoluteUrl("https://example.uz/", "/uz/faq")).toBe("https://example.uz/uz/faq");
    expect(absoluteUrl(base, "uz")).toBe("https://example.uz/uz");
  });
  it("keeps the path relative when there is no base", () => {
    expect(absoluteUrl("", "/uz")).toBe("/uz");
    expect(absoluteUrl(undefined, "/uz")).toBe("/uz");
  });
});

describe("organization and website", () => {
  it("link to each other and carry no invented fields", () => {
    const org = organization({ base, name: "Brand", description: "d" });
    const site = webSite({ base, name: "Brand", locales: ["uz", "ru", "en"] });
    expect(org).toMatchObject({ "@context": "https://schema.org", "@type": "Organization", url: `${base}/` });
    expect(site.publisher).toEqual({ "@id": org["@id"] });
    expect(site.inLanguage).toEqual(["uz", "ru", "en"]);
    expect(JSON.stringify([org, site])).not.toMatch(/aggregateRating|review|ratingValue/i);
  });
  it("omits empty optional fields", () => {
    expect(organization({ base, name: "Brand" })).not.toHaveProperty("description");
  });
});

describe("breadcrumbs", () => {
  it("numbers items from 1 with absolute URLs", () => {
    const b = breadcrumbs(base, [
      { name: "Home", path: "/uz" },
      { name: "FAQ", path: "/uz/faq" },
    ]);
    expect(b.itemListElement).toEqual([
      { "@type": "ListItem", position: 1, name: "Home", item: `${base}/uz` },
      { "@type": "ListItem", position: 2, name: "FAQ", item: `${base}/uz/faq` },
    ]);
  });
});

describe("faqPage", () => {
  it("maps every question to a Question with an Answer", () => {
    const f = faqPage({ base, path: "/uz/faq", locale: "uz", items: [{ q: "Q1?", a: "A1" }] });
    expect(f["@type"]).toBe("FAQPage");
    expect(f.mainEntity).toEqual([
      { "@type": "Question", name: "Q1?", acceptedAnswer: { "@type": "Answer", text: "A1" } },
    ]);
  });
});

describe("article", () => {
  it("has dates, language, absolute image and publisher", () => {
    const a = article({
      base,
      path: "/uz/guides/x",
      locale: "uz",
      headline: "H",
      description: "D",
      published: "2026-12-16",
      modified: "2026-12-16",
      image: "/og/photos/kazbek.jpg",
      publisher: "Brand",
    });
    expect(a).toMatchObject({
      "@type": "Article",
      datePublished: "2026-12-16",
      inLanguage: "uz",
      image: [`${base}/og/photos/kazbek.jpg`],
      mainEntityOfPage: `${base}/uz/guides/x`,
    });
  });
});

describe("touristTrip", () => {
  const trip = {
    base,
    path: "/uz/trips/1",
    name: "Tbilisi",
    description: "  Mountains  ",
    countryName: "Gruziya",
    countryCode: "GE",
    city: "Tbilisi",
    startDate: "2027-03-20",
    endDate: "2027-03-27",
  };

  it("describes destination and dates, without offers for independent trips", () => {
    const t = touristTrip(trip);
    expect(t).toMatchObject({
      "@type": "TouristTrip",
      name: "Tbilisi",
      description: "Mountains",
      startDate: "2027-03-20",
      endDate: "2027-03-27",
      itinerary: { "@type": "Place", name: "Tbilisi, Gruziya" },
    });
    expect(t).not.toHaveProperty("offers");
    expect(t).not.toHaveProperty("provider");
  });

  it("leaves dates out when they are not exact", () => {
    const t = touristTrip({ ...trip, startDate: null, endDate: null });
    expect(t).not.toHaveProperty("startDate");
    expect(t).not.toHaveProperty("endDate");
  });

  it("adds an offer only for an agency tour with a real price", () => {
    const offer = { priceMinor: 55000, currency: "USD", seatsAvailable: 3, agencyName: "Agency" };
    expect(touristTrip({ ...trip, offer }).offers).toMatchObject({
      "@type": "Offer",
      price: "550.00",
      priceCurrency: "USD",
      availability: "https://schema.org/InStock",
    });
    expect(touristTrip({ ...trip, offer: { ...offer, seatsAvailable: 0 } }).offers).toMatchObject({
      availability: "https://schema.org/SoldOut",
    });
    expect(touristTrip({ ...trip, offer: { ...offer, priceMinor: 0 } })).not.toHaveProperty("offers");
  });

  it("never contains ratings or reviews", () => {
    const t = touristTrip({
      ...trip,
      offer: { priceMinor: 1, currency: "USD", seatsAvailable: 1, agencyName: "A" },
    });
    expect(JSON.stringify(t)).not.toMatch(/aggregateRating|review|ratingValue/i);
  });
});

describe("serializeJsonLd", () => {
  it("cannot close the script tag", () => {
    const s = serializeJsonLd({ name: "</script><script>alert(1)</script>&" });
    expect(s).not.toContain("<");
    expect(s).not.toContain(">");
    expect(JSON.parse(s)).toEqual({ name: "</script><script>alert(1)</script>&" });
  });
});
