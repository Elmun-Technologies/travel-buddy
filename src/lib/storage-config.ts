// Which S3-compatible store a file goes to. Pure (reads the env passed in), so it can be unit-tested.
//
// ID documents and selfies ("id/…" keys) are biometric data of citizens: Uzbek law wants them stored
// in Uzbekistan, while the main bucket sits next to the server in Helsinki. So they get their own
// endpoint, bucket and credentials (ID_S3_*). Only ID_STORAGE_MODE=shared puts them back in the main
// bucket — allowed, but production prints a loud warning at startup.

type Env = Record<string, string | undefined>;

export type S3Config = {
  endpoint: string;
  region: string;
  bucket: string;
  accessKeyId: string;
  secretAccessKey: string;
  forcePathStyle: boolean;
};

/** Where a store's files live: an S3 bucket, a folder on disk (dev/tests), or nowhere (uploads off). */
export type StoreTarget = { kind: "s3"; s3: S3Config } | { kind: "local" } | { kind: "off" };

export type IdStorageMode = "separate" | "shared";

const isProd = (env: Env) => env.APP_ENV === "production";

export function mainS3(env: Env): S3Config | null {
  if (!(env.S3_ENDPOINT && env.S3_ACCESS_KEY && env.S3_SECRET_KEY)) return null;
  return {
    endpoint: env.S3_ENDPOINT,
    region: env.S3_REGION || "us-east-1",
    bucket: env.S3_BUCKET_FILES || "tb-files",
    accessKeyId: env.S3_ACCESS_KEY,
    secretAccessKey: env.S3_SECRET_KEY,
    forcePathStyle: env.S3_FORCE_PATH_STYLE !== "false",
  };
}

export function idS3(env: Env): S3Config | null {
  if (!(env.ID_S3_ENDPOINT && env.ID_S3_BUCKET && env.ID_S3_ACCESS_KEY_ID && env.ID_S3_SECRET_ACCESS_KEY))
    return null;
  return {
    endpoint: env.ID_S3_ENDPOINT,
    region: env.ID_S3_REGION || "us-east-1",
    bucket: env.ID_S3_BUCKET,
    accessKeyId: env.ID_S3_ACCESS_KEY_ID,
    secretAccessKey: env.ID_S3_SECRET_ACCESS_KEY,
    forcePathStyle: env.ID_S3_FORCE_PATH_STYLE !== "false",
  };
}

export const idStorageMode = (env: Env): IdStorageMode =>
  env.ID_STORAGE_MODE === "shared" ? "shared" : "separate";

/** Avatars, photos, chat pictures, agency papers. */
export function mainTarget(env: Env): StoreTarget {
  const s3 = mainS3(env);
  if (s3) return { kind: "s3", s3 };
  return isProd(env) ? { kind: "off" } : { kind: "local" };
}

/**
 * ID documents and selfies. Separate mode (default): the ID_S3_* store, else a disk folder outside
 * production, else off — production never quietly falls back to the main (foreign) bucket.
 */
export function idTarget(env: Env): StoreTarget {
  if (idStorageMode(env) === "shared") return mainTarget(env);
  const s3 = idS3(env);
  if (s3) return { kind: "s3", s3 };
  return isProd(env) ? { kind: "off" } : { kind: "local" };
}

/** Keys under these folders are ID-store files. */
export const isIdKey = (key: string) => key.startsWith("id/");

/** The startup warning for production, or null when ID storage is set up as the law wants. */
export function idStorageWarning(env: Env): string | null {
  if (!isProd(env)) return null;
  if (idStorageMode(env) === "shared")
    return (
      "WARNING: ID_STORAGE_MODE=shared — ID documents and selfies are stored in the main S3 bucket " +
      `(${env.S3_ENDPOINT ?? "not set"}). Uzbek law requires citizens' biometric data to be stored in ` +
      "Uzbekistan. Set ID_S3_* to a provider in Uzbekistan and remove ID_STORAGE_MODE. See docs/runbooks/id-storage.md"
    );
  if (!idS3(env))
    return (
      "WARNING: ID_S3_* is not set — ID verification uploads are switched off until a storage provider in " +
      "Uzbekistan is configured. See docs/runbooks/id-storage.md"
    );
  return null;
}
