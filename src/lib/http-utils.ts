import { NextResponse } from "next/server";

/** Form posts redirect back to a page; JSON clients get JSON. */
export function respond(req: Request, path: string, json: unknown, status = 200) {
  const accept = req.headers.get("accept") ?? "";
  if (accept.includes("application/json") && !accept.includes("text/html")) return NextResponse.json(json, { status });
  return NextResponse.redirect(new URL(path, req.url), 303);
}

export async function readBody(req: Request): Promise<Record<string, string>> {
  const type = req.headers.get("content-type") ?? "";
  if (type.includes("application/json")) return (await req.json()) as Record<string, string>;
  const fd = await req.formData();
  return Object.fromEntries([...fd.entries()].map(([k, v]) => [k, String(v)]));
}

export const isHttpUrl = (u?: string) => !!u && /^https?:\/\/[^\s]+$/i.test(u);
