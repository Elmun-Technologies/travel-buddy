import { describe, expect, it } from "vitest";
import { base32Decode, base32Encode, hotp, newTotpSecret, otpauthUri, totp, verifyTotp } from "./totp";

const seed = {
  sha1: Buffer.from("12345678901234567890"),
  sha256: Buffer.from("12345678901234567890123456789012"),
  sha512: Buffer.from("1234567890123456789012345678901234567890123456789012345678901234"),
};

describe("totp (RFC 6238 / RFC 4226)", () => {
  it("RFC 4226 appendix D: HOTP values for counters 0–9", () => {
    const want = [
      "755224",
      "287082",
      "359152",
      "969429",
      "338314",
      "254676",
      "287922",
      "162583",
      "399871",
      "520489",
    ];
    expect(want.map((_, i) => hotp(seed.sha1, i))).toEqual(want);
  });

  // RFC 6238 appendix B (8 digits, 30 s steps)
  const vectors: [number, string, string, string][] = [
    [59, "94287082", "46119246", "90693936"],
    [1111111109, "07081804", "68084774", "25091201"],
    [1111111111, "14050471", "67062674", "99943326"],
    [1234567890, "89005924", "91819424", "93441116"],
    [2000000000, "69279037", "90698825", "38618901"],
    [20000000000, "65353130", "77737706", "47863826"],
  ];
  it.each(vectors)("RFC 6238 test vector at T=%i", (t, sha1, sha256, sha512) => {
    const at = t * 1000;
    expect(totp(base32Encode(seed.sha1), at, { digits: 8, algorithm: "sha1" })).toBe(sha1);
    expect(totp(base32Encode(seed.sha256), at, { digits: 8, algorithm: "sha256" })).toBe(sha256);
    expect(totp(base32Encode(seed.sha512), at, { digits: 8, algorithm: "sha512" })).toBe(sha512);
  });

  it("base32 round-trips and ignores spaces, dashes, padding and case", () => {
    const buf = Buffer.from("hello, authenticator!");
    const s = base32Encode(buf);
    expect(s).toMatch(/^[A-Z2-7]+$/);
    expect(base32Decode(s)).toEqual(buf);
    expect(base32Decode(` ${s.toLowerCase().replace(/(.{4})/g, "$1-")}== `)).toEqual(buf);
    expect(base32Encode(Buffer.from("foobar"))).toBe("MZXW6YTBOI"); // RFC 4648 §10
    expect(() => base32Decode("ABC1")).toThrow();
  });

  it("accepts the current code and one step of drift either way, returns the step; rejects the rest", () => {
    const secret = newTotpSecret();
    expect(base32Decode(secret)).toHaveLength(20);
    const now = 1_800_000_000_000;
    const step = Math.floor(now / 30_000);
    expect(verifyTotp(secret, totp(secret, now), now)).toBe(step);
    expect(verifyTotp(secret, totp(secret, now - 30_000), now)).toBe(step - 1);
    expect(verifyTotp(secret, totp(secret, now + 30_000), now)).toBe(step + 1);
    expect(verifyTotp(secret, totp(secret, now - 90_000), now)).toBeNull();
    expect(verifyTotp(secret, "12345", now)).toBeNull();
    expect(verifyTotp(secret, "abcdef", now)).toBeNull();
    const c = totp(secret, now);
    expect(verifyTotp(secret, `${c.slice(0, 3)} ${c.slice(3)}`, now)).toBe(step); // "123 456" as typed
  });

  it("otpauth URI carries the secret, issuer and standard parameters", () => {
    const uri = otpauthUri("JBSWY3DPEHPK3PXP", "admin-1a2b3c4d", "Sayohatdosh");
    expect(uri.startsWith("otpauth://totp/Sayohatdosh%3Aadmin-1a2b3c4d?")).toBe(true);
    const q = new URL(uri.replace("otpauth://", "https://")).searchParams;
    expect(Object.fromEntries(q)).toEqual({
      secret: "JBSWY3DPEHPK3PXP",
      issuer: "Sayohatdosh",
      algorithm: "SHA1",
      digits: "6",
      period: "30",
    });
  });
});
