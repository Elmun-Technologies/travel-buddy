// Time-based one-time passwords (RFC 6238 / RFC 4226) with node:crypto only — no dependency.
// Pure functions: no "server-only" import, so e2e tests can compute codes too.
import { createHmac, randomBytes, timingSafeEqual } from "node:crypto";

export type TotpAlgorithm = "sha1" | "sha256" | "sha512";
export type TotpOptions = { digits?: number; period?: number; algorithm?: TotpAlgorithm };

const B32 = "ABCDEFGHIJKLMNOPQRSTUVWXYZ234567";

/** RFC 4648 base32, no padding (what authenticator apps expect in otpauth:// URIs). */
export function base32Encode(buf: Buffer) {
  let bits = 0;
  let value = 0;
  let out = "";
  for (const byte of buf) {
    value = (value << 8) | byte;
    bits += 8;
    while (bits >= 5) {
      out += B32[(value >>> (bits - 5)) & 31];
      bits -= 5;
    }
  }
  if (bits > 0) out += B32[(value << (5 - bits)) & 31];
  return out;
}

export function base32Decode(s: string) {
  const clean = s.toUpperCase().replace(/[\s=-]/g, "");
  let bits = 0;
  let value = 0;
  const out: number[] = [];
  for (const ch of clean) {
    const i = B32.indexOf(ch);
    if (i < 0) throw new Error("invalid base32");
    value = (value << 5) | i;
    bits += 5;
    if (bits >= 8) {
      out.push((value >>> (bits - 8)) & 255);
      bits -= 8;
    }
  }
  return Buffer.from(out);
}

/** 20 random bytes = 160 bits, the size RFC 4226 recommends for HMAC-SHA1. */
export const newTotpSecret = () => base32Encode(randomBytes(20));

/** RFC 4226 HOTP for one counter value. */
export function hotp(secret: Buffer, counter: number, digits = 6, algorithm: TotpAlgorithm = "sha1") {
  const msg = Buffer.alloc(8);
  msg.writeBigUInt64BE(BigInt(counter));
  const mac = createHmac(algorithm, secret).update(msg).digest();
  const offset = mac[mac.length - 1] & 0x0f;
  const bin =
    ((mac[offset] & 0x7f) << 24) |
    ((mac[offset + 1] & 0xff) << 16) |
    ((mac[offset + 2] & 0xff) << 8) |
    (mac[offset + 3] & 0xff);
  return String(bin % 10 ** digits).padStart(digits, "0");
}

export const totpStep = (timeMs: number, period = 30) => Math.floor(timeMs / 1000 / period);

/** The code an authenticator shows at `timeMs` for a base32 secret. */
export function totp(secretB32: string, timeMs = Date.now(), o: TotpOptions = {}) {
  return hotp(base32Decode(secretB32), totpStep(timeMs, o.period), o.digits ?? 6, o.algorithm);
}

/**
 * Checks a code against the current step and one step either side (clock drift ≈ ±30 s).
 * Returns the matching step (to refuse a replay of the same code later) or null.
 */
export function verifyTotp(
  secretB32: string,
  code: string,
  timeMs = Date.now(),
  o: TotpOptions & { window?: number } = {},
) {
  const digits = o.digits ?? 6;
  const clean = code.replace(/\s/g, "");
  if (!new RegExp(`^\\d{${digits}}$`).test(clean)) return null;
  const key = base32Decode(secretB32);
  const now = totpStep(timeMs, o.period);
  const window = o.window ?? 1;
  let found: number | null = null;
  for (let s = now - window; s <= now + window; s++) {
    const expected = Buffer.from(hotp(key, s, digits, o.algorithm));
    // compare every candidate (constant work), keep the match
    if (timingSafeEqual(expected, Buffer.from(clean)) && found === null) found = s;
  }
  return found;
}

/** otpauth://totp/Issuer:account?secret=…&issuer=… — scanned or typed into an authenticator app. */
export function otpauthUri(secretB32: string, account: string, issuer: string) {
  const label = encodeURIComponent(`${issuer}:${account}`);
  const q = new URLSearchParams({ secret: secretB32, issuer, algorithm: "SHA1", digits: "6", period: "30" });
  return `otpauth://totp/${label}?${q}`;
}
