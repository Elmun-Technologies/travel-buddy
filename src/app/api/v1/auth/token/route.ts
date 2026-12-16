import { apiOk, v1Authed } from "@/lib/api-v1";
import { revokeApiToken } from "@/modules/auth/tokens";

// Sign this device out: the token stops working at once.
export const DELETE = v1Authed(async ({ token }) => {
  await revokeApiToken(token!);
  return apiOk({ revoked: true });
});
