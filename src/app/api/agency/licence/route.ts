import { authedForm, json, pictureFrom } from "@/lib/api";
import { fieldErrors } from "@/lib/form";
import { DOCUMENT, ImageError, processImage } from "@/lib/images";
import { rateLimit } from "@/lib/rate-limit";
import { deleteFile, newKey, putFile, storageEnabled } from "@/lib/storage";
import { licenceSchema } from "@/modules/agencies/schema";
import { agencyOf } from "@/modules/agencies/service";
import { submitLicence } from "@/modules/agencies/licence";

// Umrah licence (Committee on Religious Affairs): number, issuer, valid-until and a photo. The agency
// owner sends it; an admin checks it. The photo is private (main bucket, admins only).
export async function POST(req: Request) {
  if (!storageEnabled()) return json({ error: "uploads_off" }, 503);
  const r = await authedForm(req, 12 * 1024 * 1024);
  if (!r.ok) return r.res;
  const { user, form } = r.value;
  const mine = await agencyOf(user.id);
  if (!mine || mine.role !== "owner") return json({ error: "forbidden" }, 403);
  if (!(await rateLimit(`agencylicence:user:${user.id}`, 5, 86_400)))
    return json({ error: "rate_limited" }, 429);
  const fields = licenceSchema.safeParse({
    number: form.get("number"),
    issuer: form.get("issuer"),
    validUntil: form.get("validUntil"),
  });
  if (!fields.success) return json({ errors: fieldErrors(fields.error) }, 422);
  const file = await pictureFrom(form, "file");
  if (!file) return json({ errors: { file: "required" } }, 422);
  let img: Buffer;
  try {
    img = await processImage(file, DOCUMENT);
  } catch (e) {
    const code = e instanceof ImageError ? e.code : "unreadable";
    return json({ error: code }, code === "too_big" ? 413 : 422);
  }
  const key = newKey("agency");
  await putFile(key, img, "image/webp");
  const res = await submitLicence(mine.agency.id, fields.data, key);
  await Promise.all(res.stale.map((k) => deleteFile(k)));
  return json({ ok: true });
}
