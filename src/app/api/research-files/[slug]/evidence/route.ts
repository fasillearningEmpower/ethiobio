import { NextResponse } from "next/server";
import { addEvidence, getPersonBySlug } from "@/lib/repo";
import { readBody, respond, isHttpUrl } from "@/lib/http-utils";

export async function POST(req: Request, { params }: { params: Promise<{ slug: string }> }) {
  const p = await getPersonBySlug((await params).slug);
  if (!p || p.kind !== "research_file") return NextResponse.json({ error: "Research file not found" }, { status: 404 });
  const b = await readBody(req);
  const claim = (b.claim ?? "").trim().slice(0, 1000);
  if (!isHttpUrl(b.url) || !claim) return NextResponse.json({ error: "A public http(s) URL and a claim are required" }, { status: 400 });
  await addEvidence(p.id, { url: b.url, title: (b.title ?? "").slice(0, 200), claim, field: b.field?.slice(0, 40) });
  return respond(req, `/research/${p.slug}`, { ok: true }, 201);
}
