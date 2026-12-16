import { describe, expect, it } from "vitest";
import { freshForEnrol, isAdminState, mfaRequired, mfaState } from "./policy";
import { hashRecovery, newRecoveryCodes, openSecret, sealSecret } from "./service";

describe("admin two-step sign-in: who gets the panel", () => {
  it("flag off, nothing set up: admin (may set up voluntarily)", () => {
    expect(mfaState({ required: false, enrolled: false, verified: false })).toBe("off");
    expect(isAdminState("off")).toBe(true);
  });
  it("flag on, nothing set up: must set up first", () => {
    expect(mfaState({ required: true, enrolled: false, verified: false })).toBe("enrol");
    expect(isAdminState("enrol")).toBe(false);
  });
  it("set up: every session must pass a code — even with the flag off", () => {
    for (const required of [true, false]) {
      expect(mfaState({ required, enrolled: true, verified: false })).toBe("verify");
      expect(mfaState({ required, enrolled: true, verified: true })).toBe("done");
    }
    expect(isAdminState("verify")).toBe(false);
    expect(isAdminState("done")).toBe(true);
  });
  it("ADMIN_2FA_REQUIRED=1 turns it on", () => {
    expect(mfaRequired({ ADMIN_2FA_REQUIRED: "1" })).toBe(true);
    expect(mfaRequired({ ADMIN_2FA_REQUIRED: "" })).toBe(false);
    expect(mfaRequired({})).toBe(false);
  });
  it("a first set-up needs a sign-in younger than 15 minutes", () => {
    const now = Date.now();
    expect(freshForEnrol(new Date(now - 14 * 60_000), now)).toBe(true);
    expect(freshForEnrol(new Date(now - 16 * 60_000), now)).toBe(false);
  });
});

describe("authenticator secret at rest and recovery codes", () => {
  it("the secret is sealed (AES-GCM) and opens only unchanged", () => {
    const sealed = sealSecret("JBSWY3DPEHPK3PXP");
    expect(sealed.startsWith("v1:")).toBe(true);
    expect(sealed).not.toContain("JBSWY3DPEHPK3PXP");
    expect(sealSecret("JBSWY3DPEHPK3PXP")).not.toBe(sealed); // random IV
    expect(openSecret(sealed)).toBe("JBSWY3DPEHPK3PXP");
    const bytes = Buffer.from(sealed.slice(3), "base64");
    bytes[bytes.length - 1] ^= 1;
    expect(openSecret(`v1:${bytes.toString("base64")}`)).toBeNull(); // tampered
    expect(openSecret("plain")).toBeNull();
  });
  it("ten distinct, typeable codes; the hash ignores case, dashes and spaces", () => {
    const codes = newRecoveryCodes();
    expect(codes).toHaveLength(10);
    expect(new Set(codes).size).toBe(10);
    for (const c of codes) expect(c).toMatch(/^[a-z2-9]{5}-[a-z2-9]{5}$/);
    expect(hashRecovery(codes[0])).toBe(hashRecovery(` ${codes[0].toUpperCase().replace("-", " ")} `));
    expect(hashRecovery(codes[0])).not.toBe(hashRecovery(codes[1]));
    expect(hashRecovery(codes[0])).toMatch(/^[0-9a-f]{64}$/);
  });
});
