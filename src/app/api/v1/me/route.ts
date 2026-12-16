import { apiOk, v1Authed } from "@/lib/api-v1";
import { ownProfileDto } from "@/lib/api-v1-dto";
import { hasTelegram } from "@/modules/auth/service";
import { getOwnProfile } from "@/modules/profiles/service";

// The signed-in person: account flags and own profile (null until onboarding is done).
export const GET = v1Authed(async ({ user }) => {
  const [profile, telegram] = await Promise.all([getOwnProfile(user.id), hasTelegram(user.id)]);
  return apiOk({
    id: user.id,
    role: user.role,
    phoneVerified: user.phoneVerified,
    telegramLinked: telegram,
    profile: profile ? ownProfileDto(profile) : null,
  });
});
