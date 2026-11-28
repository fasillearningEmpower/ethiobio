import { NextResponse } from "next/server";
import { graphData } from "@/lib/repo";
import { buildGraph, neighbourhood } from "@/lib/graph";

export const dynamic = "force-dynamic";

/** GET /api/graph[?id=Q123] — documented relationships as nodes and edges. */
export async function GET(req: Request) {
  const id = new URL(req.url).searchParams.get("id");
  const { people, relationships } = await graphData();
  const g = buildGraph(people, relationships);
  return NextResponse.json(id ? neighbourhood(g, id) : g);
}
