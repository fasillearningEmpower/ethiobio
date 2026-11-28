import { NextResponse } from "next/server";
import { createResearchFile } from "@/lib/repo";
import { stripTitles } from "@/lib/names";
import { readBody, respond } from "@/lib/http-utils";

export async function POST(req: Request) {
  const b = await readBody(req);
  const raw = (b.name ?? "").trim().slice(0, 120);
  if (!raw) return NextResponse.json({ error: "name is required" }, { status: 400 });
  const p = await createResearchFile(stripTitles(raw).name || raw, b.name_am?.slice(0, 120));
  return respond(req, `/research/${p.slug}`, { slug: p.slug }, 201);
}
