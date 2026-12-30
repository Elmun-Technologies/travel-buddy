import "server-only";
import { randomUUID } from "node:crypto";
import { mkdir, readFile, rm, writeFile } from "node:fs/promises";
import { dirname, join, resolve } from "node:path";
import { DeleteObjectCommand, GetObjectCommand, PutObjectCommand, S3Client } from "@aws-sdk/client-s3";
import { idTarget, isIdKey, mainS3, mainTarget, type S3Config, type StoreTarget } from "./storage-config";

// File storage. Production: S3-compatible buckets that are never public: every file is served
// through our own routes after a permission check. Development and tests, with no S3 settings: a
// folder on disk. Production without S3 settings: uploads are switched off (the UI hides them).
//
// Two stores: the main one (SeaweedFS next to the server) and the ID store for ID documents and
// selfies ("id/…" keys), which must be in Uzbekistan — see storage-config.ts and docs/runbooks/id-storage.md.

// turbopackIgnore: the folder is chosen at run time; without it the bundler traces the whole project.
const localDir = () => resolve(/* turbopackIgnore: true */ process.env.LOCAL_UPLOAD_DIR || ".local/uploads");

const clients = new Map<string, S3Client>();
function client(c: S3Config) {
  const id = `${c.endpoint}|${c.region}|${c.accessKeyId}`;
  let s = clients.get(id);
  if (!s) {
    s = new S3Client({
      endpoint: c.endpoint,
      region: c.region,
      forcePathStyle: c.forcePathStyle,
      credentials: { accessKeyId: c.accessKeyId, secretAccessKey: c.secretAccessKey },
    });
    clients.set(id, s);
  }
  return s;
}

const targetFor = (key: string): StoreTarget =>
  isIdKey(key) ? idTarget(process.env) : mainTarget(process.env);

/** Can people upload files right now? (Avatars, photos, chat pictures, agency papers.) */
export const storageEnabled = () => mainTarget(process.env).kind !== "off";

/** Can people send ID documents and selfies right now? Off in production until the ID store is set. */
export const idStorageEnabled = () => idTarget(process.env).kind !== "off";

/** Object key under a folder: "avatars/<uuid>.webp". Random, so a URL cannot be guessed. */
export const newKey = (folder: "avatars" | "photos" | "chat" | "id" | "agency", ext = "webp") =>
  `${folder}/${randomUUID()}.${ext}`;

const safe = (key: string) => {
  if (!/^[a-z]+\/[0-9a-f-]{36}\.[a-z]{3,4}$/.test(key)) throw new Error("bad storage key");
  return key;
};

export async function putFile(key: string, body: Buffer, contentType: string) {
  safe(key);
  const t = targetFor(key);
  if (t.kind === "s3") {
    await client(t.s3).send(
      new PutObjectCommand({ Bucket: t.s3.bucket, Key: key, Body: body, ContentType: contentType }),
    );
    return;
  }
  if (t.kind === "off") throw new Error("storage is not configured");
  const path = join(/* turbopackIgnore: true */ localDir(), key);
  await mkdir(dirname(path), { recursive: true });
  await writeFile(path, body);
}

async function readFrom(t: StoreTarget, key: string) {
  if (t.kind === "s3") {
    const r = await client(t.s3).send(new GetObjectCommand({ Bucket: t.s3.bucket, Key: key }));
    const body = Buffer.from(await r.Body!.transformToByteArray());
    return { body, contentType: r.ContentType || "application/octet-stream" };
  }
  if (t.kind === "off") return null;
  return {
    body: await readFile(join(/* turbopackIgnore: true */ localDir(), key)),
    contentType: "image/webp",
  };
}

/**
 * Before the ID store existed, "id/…" files (ID checks and agency papers) went to the main bucket.
 * Those are still read (and deleted) there; they disappear by themselves 30 days after the decision.
 */
function legacyMain(key: string, t: StoreTarget): StoreTarget | null {
  if (!isIdKey(key)) return null;
  const main = mainS3(process.env);
  if (!main || (t.kind === "s3" && t.s3.endpoint === main.endpoint && t.s3.bucket === main.bucket))
    return null;
  return { kind: "s3", s3: main };
}

export async function getFile(key: string): Promise<{ body: Buffer; contentType: string } | null> {
  safe(key);
  const t = targetFor(key);
  try {
    const f = await readFrom(t, key);
    if (f) return f;
  } catch {
    // not in the ID store: maybe an older file in the main bucket (below)
  }
  const old = legacyMain(key, t);
  if (!old) return null;
  try {
    return await readFrom(old, key);
  } catch {
    return null;
  }
}

async function deleteFrom(t: StoreTarget, key: string) {
  if (t.kind === "s3") await client(t.s3).send(new DeleteObjectCommand({ Bucket: t.s3.bucket, Key: key }));
  else if (t.kind === "local") await rm(join(/* turbopackIgnore: true */ localDir(), key), { force: true });
}

export async function deleteFile(key: string | null | undefined) {
  if (!key) return;
  try {
    safe(key);
  } catch {
    return;
  }
  const t = targetFor(key);
  // a file that is already gone is fine
  await deleteFrom(t, key).catch(() => {});
  const old = legacyMain(key, t);
  if (old) await deleteFrom(old, key).catch(() => {});
}
