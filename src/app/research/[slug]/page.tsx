import { notFound } from "next/navigation";
import type { Metadata } from "next";
import { getProfile } from "@/lib/repo";
import { discoveryLinks } from "@/lib/sources/websearch";
import { StatusBadge, CredibilityBadge } from "@/components/ui";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "Research file", robots: { index: false, follow: false } };

export default async function ResearchFile({ params }: { params: Promise<{ slug: string }> }) {
  const p = await getProfile((await params).slug);
  if (!p || p.person.kind !== "research_file") notFound();
  const num = new Map(p.sources.map((s, i) => [s.id, i + 1]));
  return (
    <div className="mt-2">
      <p className="eyebrow">Private research file · not published</p>
      <h1 className="font-serif text-3xl">{p.person.name_en}</h1>
      <p className="mt-2 rounded-lg bg-gold-100 p-3 text-sm">Identity not established. Several people may share this name. Record only public, professional information (roles, organisations, public talks, publications). Do not record contact details, addresses, family members or private matters.</p>

      <section className="card mt-6 p-5">
        <h2 className="font-serif text-xl">Evidence collected</h2>
        <table className="mt-3 w-full text-sm"><tbody>
          {p.claims.map((c) => (
            <tr key={c.id} className="border-t border-line align-top">
              <td className="py-2 pr-3">{c.value} {(JSON.parse(c.source_ids) as number[]).map((id) => <sup key={id} className="cite"><a href={`#s${num.get(id)}`}>[{num.get(id)}]</a></sup>)}</td>
              <td className="py-2 text-right"><StatusBadge status={c.status} /></td>
            </tr>
          ))}
          {!p.claims.length && <tr><td className="text-muted">Nothing yet.</td></tr>}
        </tbody></table>
        <ol className="mt-4 space-y-2 text-sm">{p.sources.map((s, i) => <li key={s.id} id={`s${i + 1}`}><b>[{i + 1}]</b> <a href={s.url} target="_blank" rel="noopener noreferrer" className="break-all">{s.title}</a> <CredibilityBadge level={s.credibility} /></li>)}</ol>
      </section>

      <section className="card mt-6 p-5">
        <h2 className="font-serif text-xl">Add public evidence</h2>
        <form action={`/api/research-files/${p.person.slug}/evidence`} method="post" className="mt-3 grid gap-2">
          <input name="url" type="url" required className="field" placeholder="Public source URL (https://…)" aria-label="Source URL" />
          <input name="title" maxLength={200} className="field" placeholder="Source title (e.g. church website, conference page)" aria-label="Source title" />
          <textarea name="claim" required maxLength={1000} className="field min-h-24" placeholder="What does this source say? (public, professional facts only)" aria-label="Claim" />
          <button className="btn justify-self-start">Add as unconfirmed evidence</button>
        </form>
      </section>

      <section className="mt-6">
        <h2 className="eyebrow">Search public sources</h2>
        <div className="mt-2 flex flex-wrap gap-2">{discoveryLinks(p.person.name_en).map((l) => <a key={l.name} href={l.url} target="_blank" rel="noopener noreferrer" className="rounded-full border border-line bg-paper px-3 py-1.5 text-sm no-underline">{l.name} ↗</a>)}</div>
      </section>
    </div>
  );
}
