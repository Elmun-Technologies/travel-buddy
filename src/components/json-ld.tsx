import { serializeJsonLd } from "@/lib/seo/jsonld";

/** One or more schema.org objects as a JSON-LD script (escaped, see serializeJsonLd). */
export function JsonLd({ data }: { data: object | object[] }) {
  return <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: serializeJsonLd(data) }} />;
}
