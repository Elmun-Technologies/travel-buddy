import { authedJson, json } from "@/lib/api";
import { track } from "@/lib/track";
import { fieldErrors } from "@/lib/form";
import { sourceProps } from "@/lib/source";
import { profileSchema } from "@/modules/profiles/schema";
import { saveProfile } from "@/modules/profiles/service";
import { getFirstSource } from "@/modules/users/service";

// Profile save (onboarding + edit). A plain route, not a Server Action: it keeps working
// for pages opened before a deploy (Telegram keeps Mini App pages open for a long time).
export async function POST(req: Request) {
  const r = await authedJson(req);
  if (!r.ok) return r.res;
  const parsed = profileSchema.safeParse(r.value.body);
  if (!parsed.success) return json({ errors: fieldErrors(parsed.error) }, 422);
  const userId = r.value.user.id;
  const { created } = await saveProfile(userId, parsed.data);
  // first: onboarding finished (the "completed profile" step of the funnel), with the sign-up source.
  track("profile_saved", userId, { first: created, ...sourceProps(await getFirstSource(userId)) });
  return json({ ok: true });
}
