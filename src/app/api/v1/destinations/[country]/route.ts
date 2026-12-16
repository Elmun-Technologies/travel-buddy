import { apiError, apiOk, v1 } from "@/lib/api-v1";
import { tripCardDto } from "@/lib/api-v1-dto";
import { COUNTRIES } from "@/lib/catalog";
import { getPrices, getVisaRule } from "@/modules/destinations/service";
import { feedFilterSchema } from "@/modules/trips/schema";
import { listFeedAfter } from "@/modules/trips/service";

// A destination: visa rule for the Uzbek passport, typical prices, and groups forming there now.
export const GET = v1<RouteContext<"/api/v1/destinations/[country]">>(
  "optional",
  async ({ user }, { params }) => {
    const country = (await params).country.toUpperCase();
    if (!(COUNTRIES as readonly string[]).includes(country)) return apiError("not_found", 404);
    const [visa, prices, feed] = await Promise.all([
      getVisaRule(country),
      getPrices(country),
      listFeedAfter(user?.id ?? null, feedFilterSchema.parse({ country, all: "1" }), null),
    ]);
    return apiOk({
      country,
      visa: visa && {
        status: visa.status,
        maxStayDays: visa.maxStayDays,
        visaName: visa.visaName,
        documents: visa.documents,
        notes: visa.notes,
        checkedAt: visa.checkedAt,
        sourceUrl: visa.sourceUrl,
        isSample: visa.isSample,
      },
      prices: prices.map((p) => ({
        roomType: p.roomType,
        days: p.days,
        p25: p.p25,
        median: p.median,
        p75: p.p75,
        sampleSize: p.sampleSize,
        items: p.items,
        isSample: p.isSample,
      })),
      trips: feed.items.map(tripCardDto),
      people: feed.items.reduce((s, x) => s + x.approvedCount, 0),
    });
  },
);
