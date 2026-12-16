import { describe, expect, it } from "vitest";
import { idStorageWarning, idTarget, isIdKey, mainTarget } from "./storage-config";

const main = { S3_ENDPOINT: "https://s3.hel.example", S3_ACCESS_KEY: "a", S3_SECRET_KEY: "b" };
const uz = {
  ID_S3_ENDPOINT: "https://s3.tashkent.example",
  ID_S3_REGION: "uz-tas-1",
  ID_S3_BUCKET: "tb-id",
  ID_S3_ACCESS_KEY_ID: "c",
  ID_S3_SECRET_ACCESS_KEY: "d",
};
const prod = { APP_ENV: "production" };

describe("ID storage config (biometric data stays in Uzbekistan)", () => {
  it("routes id/ keys only", () => {
    expect(isIdKey("id/0f8e4b5c-1111-4222-8333-444455556666.webp")).toBe(true);
    expect(isIdKey("agency/0f8e4b5c-1111-4222-8333-444455556666.webp")).toBe(false);
    expect(isIdKey("avatars/x.webp")).toBe(false);
  });

  it("separate (default): ID files go to the ID_S3_* store, never the main bucket", () => {
    const t = idTarget({ ...prod, ...main, ...uz });
    expect(t).toEqual({
      kind: "s3",
      s3: {
        endpoint: "https://s3.tashkent.example",
        region: "uz-tas-1",
        bucket: "tb-id",
        accessKeyId: "c",
        secretAccessKey: "d",
        forcePathStyle: true,
      },
    });
    expect(mainTarget({ ...prod, ...main, ...uz })).toMatchObject({ kind: "s3", s3: { bucket: "tb-files" } });
    expect(idStorageWarning({ ...prod, ...main, ...uz })).toBeNull();
  });

  it("production without ID_S3_*: ID uploads are off (no quiet fallback abroad) and a warning is printed", () => {
    expect(idTarget({ ...prod, ...main })).toEqual({ kind: "off" });
    expect(idTarget({ ...prod, ...main, ID_S3_ENDPOINT: "https://x" })).toEqual({ kind: "off" }); // incomplete
    expect(idStorageWarning({ ...prod, ...main })).toMatch(/ID_S3_\* is not set/);
  });

  it("development without any S3: a local folder for both stores", () => {
    expect(idTarget({ APP_ENV: "development" })).toEqual({ kind: "local" });
    expect(mainTarget({ APP_ENV: "development" })).toEqual({ kind: "local" });
    expect(idStorageWarning({ APP_ENV: "development" })).toBeNull();
  });

  it("ID_STORAGE_MODE=shared: the main bucket, with a loud warning in production only", () => {
    const shared = { ...main, ...uz, ID_STORAGE_MODE: "shared" };
    expect(idTarget({ ...prod, ...shared })).toMatchObject({
      kind: "s3",
      s3: { endpoint: "https://s3.hel.example", bucket: "tb-files" },
    });
    expect(idStorageWarning({ ...prod, ...shared })).toMatch(/ID_STORAGE_MODE=shared[^]*Uzbekistan/);
    expect(idStorageWarning({ APP_ENV: "staging", ...shared })).toBeNull();
    // shared with no main bucket in production: nowhere to put them
    expect(idTarget({ ...prod, ID_STORAGE_MODE: "shared" })).toEqual({ kind: "off" });
  });
});
