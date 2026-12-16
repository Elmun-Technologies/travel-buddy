import { expect, it } from "vitest";
import { keepIdentity, profileSchema } from "./schema";

const base = { displayName: "Nodira", birthDate: "1998-03-21", languages: ["uz"], city: "", bio: "" };

it("women-only group preference needs gender female", () => {
  expect(profileSchema.safeParse({ ...base, gender: "female", groupPref: "women_only" }).success).toBe(true);
  const r = profileSchema.safeParse({ ...base, gender: "male", groupPref: "women_only" });
  expect(r.success).toBe(false);
  expect(r.error?.issues[0]).toMatchObject({ path: ["groupPref"], message: "women_only_pref" });
});

it("new preference fields stay optional (profile edit doesn't send them)", () => {
  const r = profileSchema.safeParse({ ...base, gender: null });
  expect(r.success && r.data.groupPref === undefined && r.data.dreamDestinations === undefined).toBe(true);
});

it("keeps birth date and gender after the first save (a missing gender can be set once)", () => {
  const input = profileSchema.parse({ ...base, birthDate: "2000-01-01", gender: "female", groupPref: "women_only" });
  expect(keepIdentity(input, null)).toEqual(input);
  const kept = keepIdentity(input, { birthDate: "1998-03-21", gender: "male" });
  expect(kept).toMatchObject({ birthDate: "1998-03-21", gender: "male", groupPref: undefined });
  expect(keepIdentity(input, { birthDate: "1998-03-21", gender: null })).toMatchObject({ gender: "female" });
});
