import Link from "next/link";
import type { Metadata } from "next";
import { SearchBox, CredibilityBadge } from "@/components/ui";
import { discover } from "@/lib/research/discover";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "Search", robots: { index: false } };

export default async function SearchPage({ searchParams }: { searchParams: Promise<{ q?: string }> }) {
  const { q = "" } = await searchParams;
  if (!q.trim()) return <div className="mt-6"><SearchBox /></div>;
  const r = await discover(q);
  const allDown = r.errors.includes("Wikipedia (Amharic)") && r.errors.includes("Wikidata") && (r.errors.includes("Wikipedia (English)") || /[ሀ-፿]/.test(r.name));
  return (
    <div className="mt-2">
      <SearchBox defaultValue={q} />
      <h1 className="mt-6 font-serif text-3xl">Results for “{r.name || q}”</h1>
      {allDown && <p className="mt-3 rounded-lg bg-rose-50 p-3 text-rose-900">Wikipedia and Wikidata could not be reached just now. Try again in a minute, or use the source links below.</p>}
      {r.errors.length > 0 && !allDown && <p className="mt-3 text-sm text-muted">Some sources did not respond: {r.errors.join(", ")}.</p>}
      {r.notes.map((n) => <p key={n} className="mt-3 rounded-lg bg-gold-100 p-3 text-sm">{n}</p>)}

      {r.local.length > 0 && (
        <section className="mt-6">
          <h2 className="eyebrow">Already on EthioBio</h2>
          <div className="mt-2 flex flex-wrap gap-2">{r.local.map((p) => <Link key={p.id} href={p.kind === "research_file" ? `/research/${p.slug}` : `/people/${p.slug}`} className="btn btn-ghost">{p.name_en}{p.kind === "research_file" ? " (research file)" : ""}</Link>)}</div>
        </section>
      )}

      <section className="mt-6">
        <h2 className="eyebrow">Documented people (Wikidata + Wikipedia) · {r.candidates.length}</h2>
        <div className="mt-3 grid gap-3">
          {r.candidates.map((c) => (
            <article key={c.wikidataId} className={`card p-4 sm:p-5 ${c.ethiopian ? "" : "opacity-75"}`}>
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div className="min-w-0">
                  <h3 className="text-lg font-bold">{c.nameEn} {c.nameAm && <span className="font-normal text-muted">· {c.nameAm}</span>}</h3>
                  {c.description && <p className="text-muted">{c.description}</p>}
                </div>
                {c.existingSlug ? (
                  <Link href={`/people/${c.existingSlug}`} className="btn">View profile</Link>
                ) : (
                  <form action="/api/profiles" method="post"><input type="hidden" name="qid" value={c.wikidataId} /><button className="btn">Build cited profile</button></form>
                )}
              </div>
              {c.snippet && <p className="mt-2 line-clamp-3 text-sm leading-6">{c.snippet}</p>}
              <p className="mt-2 flex flex-wrap gap-x-3 gap-y-1 text-xs text-muted">
                <span>Match {Math.round(c.score * 100)}%</span>{c.reasons.map((x) => <span key={x}>· {x}</span>)}
                <a href={`https://www.wikidata.org/wiki/${c.wikidataId}`} target="_blank" rel="noopener noreferrer">{c.wikidataId} ↗</a>
              </p>
            </article>
          ))}
          {!r.candidates.length && <p className="text-muted">No documented person matched.</p>}
        </div>
      </section>

      {r.webLeads.length > 0 && (
        <section className="mt-8">
          <h2 className="eyebrow">Web leads (unverified)</h2>
          <ul className="mt-3 grid gap-2">
            {r.webLeads.map((w) => (
              <li key={w.url} className="card p-3 text-sm"><a href={w.url} target="_blank" rel="noopener noreferrer" className="font-semibold">{w.title}</a> <CredibilityBadge level={w.credibility} /><br /><span className="text-muted">{w.source} — {w.snippet}</span></li>
            ))}
          </ul>
        </section>
      )}

      <section className="mt-8">
        <h2 className="eyebrow">Search other public sources (opens externally · leads, not evidence)</h2>
        <div className="mt-3 flex flex-wrap gap-2">{r.links.map((l) => <a key={l.name} href={l.url} target="_blank" rel="noopener noreferrer" className="rounded-full border border-line bg-paper px-3 py-1.5 text-sm no-underline">{l.name} ↗</a>)}</div>
      </section>

      <section className="card mt-8 p-5">
        <h2 className="font-serif text-xl">Not a documented public figure?</h2>
        <p className="mt-2 text-sm text-muted">Start a private research file. It is not published or indexed. Add only public, professional sources; every item stays <b>Unconfirmed</b> until an editor reviews it.</p>
        <form action="/api/research-files" method="post" className="mt-3 flex flex-col gap-2 sm:flex-row">
          <input name="name" required defaultValue={r.name} className="field flex-1" aria-label="Name" />
          <button className="btn btn-ghost">Start research file</button>
        </form>
      </section>
    </div>
  );
}
