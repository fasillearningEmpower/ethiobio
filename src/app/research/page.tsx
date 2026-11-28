import Link from "next/link";
import type { Metadata } from "next";
import { listPeople } from "@/lib/repo";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "Research files", robots: { index: false } };

export default async function ResearchFiles() {
  const files = await listPeople({ kind: "research_file", limit: 100 });
  return (
    <div className="mt-2">
      <h1 className="font-serif text-3xl">Research files</h1>
      <p className="mt-2 max-w-2xl text-muted">Working files for people who are not (yet) documented public figures. They are never published or indexed. Every item stays <b>Unconfirmed</b> until an editor reviews it and, for living private individuals, until the person consents.</p>
      <ul className="mt-6 grid gap-2">
        {files.map((f) => <li key={f.id} className="card p-4"><Link href={`/research/${f.slug}`} className="font-semibold">{f.name_en}</Link> <span className="text-sm text-muted">· opened {f.created_at.slice(0, 10)}</span></li>)}
        {!files.length && <li className="text-muted">No research files yet. Start one from a search with no documented match.</li>}
      </ul>
    </div>
  );
}
