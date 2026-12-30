import { z } from "zod";

const code = z.string().trim().min(6).max(20);

/** POST /api/admin/mfa — set up the authenticator, enter a code, use a recovery code, new recovery codes. */
export const mfaOp = z.discriminatedUnion("op", [
  z.object({ op: z.literal("enrol.start") }),
  z.object({ op: z.literal("enrol.confirm"), code }),
  z.object({ op: z.literal("verify"), code }),
  z.object({ op: z.literal("recover"), code }),
  z.object({ op: z.literal("codes.new") }),
]);
export type MfaOp = z.infer<typeof mfaOp>;
