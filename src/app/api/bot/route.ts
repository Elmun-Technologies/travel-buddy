import { connection } from "next/server";
import { botUsername } from "@/lib/format";
import { botStartLink, parseSource } from "@/lib/source";

// Landing CTAs point here: the landing is prerendered at build time, the bot name is runtime env.
// ?src=src_seo_landing (allow-listed codes only) becomes /start src_seo_landing in the bot.
export async function GET(req: Request) {
  await connection();
  const bot = botUsername();
  const src = parseSource(new URL(req.url).searchParams.get("src"));
  return Response.redirect(bot ? botStartLink(bot, src) : new URL("/", req.url).toString(), 302);
}
