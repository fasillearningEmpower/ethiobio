import Link from "next/link";
import type { Metadata } from "next";
import { config } from "@/lib/config";
import { listCorrections, listPeople, stats } from "@/lib/repo";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "Editorial dashboard", robots: { index: false, follow: false } };

export default async function Admin({ searchParams }: { searchParams: Promise<{ token?: string }> }) {
  const { token = "" } = await searchParams;
  if (!config.adminToken || token !== config.adminToken)
    return (
      <form className="card mx-auto mt-10 max-w-sm space-y-3 p-6" method="get">
        <h1 className="font-serif text-2xl">Editorial dashboard</h1>
        {!config.adminToken && <p className="text-sm text-muted">Set ETHIOBIO_ADMIN_TOKEN on the server to enable this page.</p>}
        <input name="token" type="password" className="field" placeholder="Admin token" aria-label="Admin token" />
        <button className="btn w-full">Open</button>
      </form>
    );
  const s = await stats();
  const corrections = await listCorrections();
  const people = await listPeople({ limit: 100 });
  const files = await listPeople({ kind: "research_file", limit: 100 });
  const Act = ({ action, id, status, label }: { action: string; id: number; status?: string; label: string }) => (
    <form action="/api/admin" method="post" className="inline">
      <input type="hidden" name="token" value={token} /><input type="hidden" name="action" value={action} /><input type="hidden" name="id" value={id} />{status && <input type="hidden" name="status" value={status} />}
      <button className="text-sm font-semibold text-green-600 underline">{label}</button>
    </form>
  );
  return (
    <div className="mt-2 space-y-8">
      <h1 className="font-serif text-3xl">Editorial dashboard</h1>
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-6">{Object.entries(s).map(([k, v]) => <div key={k} className="card p-3"><div className="font-serif text-2xl">{v}</div><div className="text-xs text-muted">{k}</div></div>)}</div>
      <section><h2 className="font-serif text-2xl">Correction, removal and claim requests</h2>
        <ul className="mt-3 grid gap-2">{corrections.map((c) => (
          <li key={c.id} className="card p-4 text-sm"><b className="capitalize">{c.kind.replace("_", " ")}</b> · {c.slug ? <Link href={`/people/${c.slug}`}>{c.name_en}</Link> : "general"} · {c.created_at} · <span className={c.status === "open" ? "text-amber-700" : "text-emerald-700"}>{c.status}</span>
            <p className="mt-1 whitespace-pre-wrap">{c.message}</p>{c.evidence_url && <a href={c.evidence_url} target="_blank" rel="noopener noreferrer">Evidence ↗</a>}{c.contact && <p className="text-muted">Contact: {c.contact}</p>}
            <div className="mt-2">{c.status === "open" ? <Act action="correction_status" id={c.id} status="resolved" label="Mark resolved" /> : <Act action="correction_status" id={c.id} status="open" label="Reopen" />}</div></li>))}
          {!corrections.length && <li className="text-muted">No requests.</li>}</ul></section>
      <section><h2 className="font-serif text-2xl">Profiles</h2>
        <table className="mt-3 w-full text-sm"><tbody>{people.map((p) => (
          <tr key={p.id} className="border-t border-line"><td className="py-2"><Link href={`/people/${p.slug}`}>{p.name_en}</Link></td><td>{p.review_status}</td>
            <td className="space-x-3 text-right">{p.review_status === "reviewed" ? <Act action="review" id={p.id} status="unreviewed" label="Unmark" /> : <Act action="review" id={p.id} status="reviewed" label="Mark reviewed" />}<Act action="delete_person" id={p.id} label="Remove" /></td></tr>))}</tbody></table></section>
      <section><h2 className="font-serif text-2xl">Research files</h2>
        <ul className="mt-3 grid gap-1 text-sm">{files.map((f) => <li key={f.id}><Link href={`/research/${f.slug}`}>{f.name_en}</Link> · <Act action="delete_person" id={f.id} label="Delete" /></li>)}</ul></section>
    </div>
  );
}
