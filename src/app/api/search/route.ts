import { NextResponse } from "next/server";
import { discover } from "@/lib/research/discover";

export async function GET(req: Request) {
  const q = new URL(req.url).searchParams.get("q")?.trim() ?? "";
  if (!q) return NextResponse.json({ error: "q is required" }, { status: 400 });
  return NextResponse.json(await discover(q));
}
