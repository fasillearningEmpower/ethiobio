import { NextResponse } from "next/server";
import { getProfile } from "@/lib/repo";

/** Public read API (the base for future API licensing). Research files are never exposed. */
export async function GET(_req: Request, { params }: { params: Promise<{ slug: string }> }) {
  const p = await getProfile((await params).slug);
  if (!p || p.person.kind === "research_file") return NextResponse.json({ error: "Not found" }, { status: 404 });
  return NextResponse.json({
    ...p,
    claims: p.claims.map((c) => ({ ...c, source_ids: JSON.parse(c.source_ids) })),
    relationships: p.relationships.map((r) => ({ ...r, source_ids: JSON.parse(r.source_ids) })),
    biographies: p.biographies.map((b) => ({ ...b, content: JSON.parse(b.content) })),
  });
}
