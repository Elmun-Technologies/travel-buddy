import type { NextConfig } from "next";
import createNextIntlPlugin from "next-intl/plugin";

// Every response. Framing is allowed only for ourselves and Telegram's web clients (the Mini App
// runs in an iframe on web.telegram.org); location is ours alone (SOS sharing), camera/mic nobody's.
const SECURITY_HEADERS = [
  { key: "Strict-Transport-Security", value: "max-age=31536000; includeSubDomains" },
  { key: "X-Content-Type-Options", value: "nosniff" },
  { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
  { key: "Permissions-Policy", value: "geolocation=(self), camera=(), microphone=(), payment=()" },
  {
    key: "Content-Security-Policy",
    value: "frame-ancestors 'self' https://web.telegram.org https://*.telegram.org; base-uri 'self'; object-src 'none'",
  },
];

const nextConfig: NextConfig = {
  output: "standalone",
  cacheComponents: true,
  partialPrefetching: true,
  reactCompiler: true,
  // deploymentId comes from NEXT_DEPLOYMENT_ID (git SHA, set in the Docker build).
  // HTML must never be cached: Telegram's WebView would keep a page from an old build.
  async headers() {
    return [
      { source: "/:locale(uz|ru|en)/:path*", headers: [{ key: "Cache-Control", value: "no-store" }] },
      { source: "/:path*", headers: SECURITY_HEADERS },
    ];
  },
  turbopack: {
    rules: {
      "*.css": {
        loaders: ["@tailwindcss/turbopack"],
        as: "*.css",
      },
    },
  },
};

export default createNextIntlPlugin("./src/i18n/request.ts")(nextConfig);
