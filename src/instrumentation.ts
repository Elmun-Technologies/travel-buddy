import * as Sentry from "@sentry/nextjs";
import { idStorageWarning } from "@/lib/storage-config";

// Errors only (no tracing) to stay light on the shared server. No DSN → Sentry is off.
export async function register() {
  // Loud, once per start: ID documents and selfies must not quietly land outside Uzbekistan.
  const idWarning = idStorageWarning(process.env);
  if (idWarning) console.warn(`\n${"!".repeat(80)}\n${idWarning}\n${"!".repeat(80)}\n`);
  if (!process.env.SENTRY_DSN) return;
  Sentry.init({
    dsn: process.env.SENTRY_DSN,
    environment: process.env.APP_ENV ?? "development",
    release: process.env.NEXT_DEPLOYMENT_ID,
    tracesSampleRate: 0,
  });
}

export const onRequestError = Sentry.captureRequestError;
