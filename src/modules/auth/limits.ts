import "server-only";
import { rateLimit } from "@/lib/rate-limit";

/**
 * Login limits: per account (10 per 10 min) and a generous per-IP ceiling. Mobile carriers put many
 * people behind one address (CGNAT), so a tight IP limit would lock real users out during an ad burst.
 * Shared by the web login (cookie) and the app's token login (/api/v1/auth/telegram): one budget.
 */
export async function loginAllowed(ip: string, account: string) {
  return (await rateLimit(`login:acct:${account}`, 10, 600)) && (await rateLimit(`login:ip:${ip}`, 300, 600));
}
