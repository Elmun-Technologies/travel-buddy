import { z } from "zod";
import { pictureResponse } from "@/lib/media";
import { getSessionUser } from "@/lib/session";
import { licenceDocKey } from "@/modules/agencies/licence";

// Photo of an agency's umrah licence: administrators only, never cached.
export async function GET(_req: Request, { params }: RouteContext<"/api/admin/licence-doc/[id]">) {
  const id = z.uuid().safeParse((await params).id);
  const user = await getSessionUser();
  if (!id.success || user?.role !== "admin") return new Response("Not found", { status: 404 });
  const res = await pictureResponse(await licenceDocKey(id.data), 0);
  res.headers.set("cache-control", "no-store");
  return res;
}
