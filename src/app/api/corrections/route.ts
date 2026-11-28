import { NextResponse } from "next/server";
import { addCorrection, getPersonBySlug } from "@/lib/repo";
import { readBody, respond, isHttpUrl } from "@/lib/http-utils";

const KINDS = new Set(["correction", "removal", "claim_profile"]);

export async function POST(req: Request) {
  const b = await readBody(req);
  const message = (b.message ?? "").trim().slice(0, 2000);
  if (!message || !KINDS.has(b.kind)) return NextResponse.json({ error: "kind and message are required" }, { status: 400 });
  const person = b.slug ? await getPersonBySlug(b.slug) : undefined;
  await addCorrection({
    person_id: person?.id ?? null, kind: b.kind, message,
    evidence_url: isHttpUrl(b.evidence_url) ? b.evidence_url : null,
    contact: (b.contact ?? "").trim().slice(0, 200) || null,
  });
  return respond(req, person ? `/people/${person.slug}?sent=1` : "/methodology?sent=1", { ok: true }, 201);
}
