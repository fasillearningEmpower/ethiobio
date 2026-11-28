import { NextResponse } from "next/server";
import { config } from "@/lib/config";
import { setCorrectionStatus, setClaimStatus, setReviewStatus, deletePerson, type ClaimStatus } from "@/lib/repo";
import { readBody } from "@/lib/http-utils";

const STATUSES = new Set(["verified", "reported", "unconfirmed", "disputed", "unavailable"]);

/** Editorial actions. Requires ETHIOBIO_ADMIN_TOKEN (sent as the `token` field). */
export async function POST(req: Request) {
  const b = await readBody(req);
  if (!config.adminToken || b.token !== config.adminToken) return NextResponse.json({ error: "Not authorised" }, { status: 401 });
  const id = Number(b.id);
  switch (b.action) {
    case "correction_status": await setCorrectionStatus(id, b.status === "resolved" ? "resolved" : "open"); break;
    case "claim_status": if (!STATUSES.has(b.status)) return NextResponse.json({ error: "bad status" }, { status: 400 }); await setClaimStatus(id, b.status as ClaimStatus); break;
    case "review": await setReviewStatus(id, b.status === "reviewed" ? "reviewed" : "unreviewed"); break;
    case "delete_person": await deletePerson(id); break;
    default: return NextResponse.json({ error: "Unknown action" }, { status: 400 });
  }
  return NextResponse.redirect(new URL(`/admin?token=${encodeURIComponent(b.token)}`, req.url), 303);
}
