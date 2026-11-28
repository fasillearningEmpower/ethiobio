import { NextResponse } from "next/server";
import { buildProfileFromWikidata } from "@/lib/research/profile";
import { readBody, respond } from "@/lib/http-utils";

/** Build (or refresh) a cited profile from a Wikidata ID. */
export async function POST(req: Request) {
  const { qid } = await readBody(req);
  if (!qid || !/^Q\d+$/.test(qid)) return NextResponse.json({ error: "A Wikidata ID such as Q171500 is required" }, { status: 400 });
  try {
    const r = await buildProfileFromWikidata(qid);
    return respond(req, `/people/${r.person.slug}`, { slug: r.person.slug, claims: r.claims, sources: r.sources });
  } catch (e) {
    return NextResponse.json({ error: e instanceof Error ? e.message : "Profile build failed" }, { status: 502 });
  }
}
