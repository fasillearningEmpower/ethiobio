import Link from "next/link";
import { notFound } from "next/navigation";
import type { Metadata } from "next";
import { getProfile, graphData, type ClaimRow } from "@/lib/repo";
import { buildGraph, neighbourhood } from "@/lib/graph";
import { RelationshipGraph } from "@/components/graph";
import { FIELD_LABELS } from "@/lib/research/profile";
import { StatusBadge, CredibilityBadge, Avatar } from "@/components/ui";
import type { BioParagraph } from "@/lib/research/biography";
import { config } from "@/lib/config";
import { humanDate } from "@/lib/names";

export const dynamic = "force-dynamic";

export async function generateMetadata({ params }: { params: Promise<{ slug: string }> }): Promise<Metadata> {
  const p = await getProfile((await params).slug);
  if (!p) return {};
  return {
    title: `${p.person.name_en}${p.person.name_am ? ` (${p.person.name_am})` : ""}`,
    description: p.person.description_en ?? `Cited biography of ${p.person.name_en} on EthioBio.`,
    alternates: { canonical: `/people/${p.person.slug}` },
    robots: p.person.kind === "research_file" ? { index: false } : undefined,
  };
}

export default async function PersonPage({ params }: { params: Promise<{ slug: string }> }) {
  const p = await getProfile((await params).slug);
  if (!p || p.person.kind === "research_file") notFound();
  const { person, sources, claims, relationships, biographies } = p;
  const num = new Map(sources.map((s, i) => [s.id, i + 1]));
  const gd = await graphData();
  const centre = person.wikidata_id ?? `p${person.id}`;
  const network = neighbourhood(buildGraph(gd.people, gd.relationships), centre);
  const Cites = ({ ids }: { ids: number[] }) => (
    <>{ids.map((id) => num.get(id)).filter(Boolean).sort((a, b) => a! - b!).map((n) => <sup key={n} className="cite"><a href={`#source-${n}`}>[{n}]</a></sup>)}</>
  );
  const bio = (lang: string) => {
    const b = biographies.find((x) => x.language === lang);
    return { paras: b ? (JSON.parse(b.content) as BioParagraph[]) : [], method: b?.method, model: b?.model };
  };
  const en = bio("en"), am = bio("am");
  /** Group inline sentences into paragraphs. */
  const paragraphs = (ps: BioParagraph[]) => ps.reduce<BioParagraph[][]>((acc, x) => (x.inline && acc.length ? acc[acc.length - 1].push(x) : acc.push([x]), acc), []);
  const Bio = ({ ps }: { ps: BioParagraph[] }) => <>{paragraphs(ps).map((group, i) => <p key={i}>{group.map((x, j) => <span key={j}>{j > 0 && " "}{x.text}<Cites ids={x.cites} /></span>)}</p>)}</>;
  const facts = claims.filter((c) => c.field !== "note");
  const timeline = claims
    .filter((c) => c.status !== "unavailable" && (c.start_date || ["birth_date", "death_date"].includes(c.field)))
    .map((c) => ({ c, date: c.field === "birth_date" || c.field === "death_date" ? c.value : c.start_date! }))
    .filter((t) => /^-?\d{1,4}/.test(t.date))
    .sort((a, b) => parseInt(a.date) - parseInt(b.date) || a.date.localeCompare(b.date));
  const grouped = Object.entries(
    facts.reduce<Record<string, ClaimRow[]>>((acc, c) => ((acc[c.field] ??= []).push(c), acc), {}),
  );
  const jsonLd = {
    "@context": "https://schema.org", "@type": "Person", name: person.name_en, alternateName: [person.name_am, ...JSON.parse(person.aliases)].filter(Boolean),
    description: person.description_en ?? undefined, image: person.image_url ?? undefined,
    url: `${config.siteUrl}/people/${person.slug}`, sameAs: sources.filter((s) => ["wikidata", "wikipedia"].includes(s.source_type)).map((s) => s.url),
  };

  return (
    <article className="mt-2">
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd).replace(/</g, "\\u003c") }} />
      <header className="flex flex-col gap-4 sm:flex-row sm:items-center">
        <Avatar name={person.name_en} image={person.image_url} />
        <div>
          <p className="eyebrow">{person.category ?? "Profile"}</p>
          <h1 className="font-serif text-4xl leading-tight">{person.name_en}</h1>
          {person.name_am && <p className="text-xl text-muted" lang="am">{person.name_am}</p>}
          {person.description_en && <p className="mt-1">{person.description_en}</p>}
          <p className="mt-2 text-xs text-muted">
            {person.review_status === "reviewed" ? "Reviewed by an editor" : "Automatically researched · not yet reviewed by an editor"} · updated {person.updated_at.slice(0, 10)}
          </p>
        </div>
      </header>

      <div className="mt-8 grid gap-6 lg:grid-cols-[1fr_340px]">
        <div className="min-w-0 space-y-6">
          <section className="card p-5 sm:p-6">
            <div className="flex items-baseline justify-between gap-2"><h2 className="font-serif text-2xl">Biography</h2><span className="text-xs text-muted">{en.method === "claude" ? `Written by AI (${en.model}) from cited claims` : "Assembled from cited claims"}</span></div>
            <div className="prose-bio mt-3">{en.paras.length ? <Bio ps={en.paras} /> : <p className="text-muted">Not enough sourced information to write a biography yet.</p>}</div>
            <h3 className="mt-4 font-serif text-xl" lang="am">የሕይወት ታሪክ</h3>
            <div className="prose-bio mt-2" lang="am">{am.paras.length ? <Bio ps={am.paras} /> : <p className="text-muted">የአማርኛ የሕይወት ታሪክ ገና አልተዘጋጀም። (Amharic biography not yet available.)</p>}</div>
          </section>

          <section className="card p-5 sm:p-6">
            <h2 className="font-serif text-2xl">Facts and their status</h2>
            <div className="mt-3 overflow-x-auto">
              <table className="w-full text-sm">
                <tbody>
                  {grouped.map(([field, cs]) => cs.map((c, i) => (
                    <tr key={c.id} className="border-t border-line align-top">
                      <th className="w-36 py-2 pr-3 text-left font-semibold text-muted">{i === 0 ? FIELD_LABELS[field] ?? field : ""}</th>
                      <td className="py-2 pr-3">{["birth_date", "death_date"].includes(c.field) ? humanDate(c.value) : c.value}{c.value_am && <span className="text-muted" lang="am"> · {c.value_am}</span>}{c.start_date && c.field !== "birth_date" && <span className="text-muted"> ({humanDate(c.start_date)}{c.end_date ? ` – ${humanDate(c.end_date)}` : ""})</span>}<Cites ids={JSON.parse(c.source_ids)} />{c.note && <div className="text-xs text-muted">{c.note}</div>}</td>
                      <td className="py-2 text-right"><StatusBadge status={c.status} /></td>
                    </tr>
                  )))}
                </tbody>
              </table>
            </div>
          </section>

          {timeline.length > 1 && (
            <section className="card p-5 sm:p-6">
              <h2 className="font-serif text-2xl">Timeline</h2>
              <ol className="mt-3 border-l-2 border-gold-400 pl-4">
                {timeline.map(({ c, date }) => (
                  <li key={c.id} className="mb-3"><span className="font-bold text-green-800">{date.slice(0, 4).replace(/^-/, "")}</span> — {FIELD_LABELS[c.field] ?? c.field}: {["birth_date", "death_date"].includes(c.field) ? humanDate(c.value) : c.value}<Cites ids={JSON.parse(c.source_ids)} /></li>
                ))}
              </ol>
            </section>
          )}
        </div>

        <aside className="space-y-6">
          {(relationships.length > 0 || network.edges.length > 0) && (
            <section className="card p-5" id="connections">
              <h2 className="font-serif text-xl">Documented relationships</h2>
              <p className="mt-1 text-xs text-muted">Only relationships recorded in public sources, where the relative has their own public record.</p>
              {network.edges.length > 0 && <div className="mt-3"><RelationshipGraph graph={network} centre={centre} title={`Documented relationships of ${person.name_en}`} /></div>}
              <ul className="mt-3 space-y-2 text-sm">
                {relationships.map((r) => (
                  <li key={r.id} className="flex justify-between gap-2">
                    <span><span className="capitalize text-muted">{r.relation}:</span> <Link href={`/search?q=${encodeURIComponent(r.related_name)}`}>{r.related_name}</Link><Cites ids={JSON.parse(r.source_ids)} /></span>
                    <StatusBadge status={r.status} />
                  </li>
                ))}
              </ul>
            </section>
          )}
          <section className="card p-5" id="sources">
            <h2 className="font-serif text-xl">Sources</h2>
            <ol className="mt-3 space-y-3 text-sm">
              {sources.map((s, i) => (
                <li key={s.id} id={`source-${i + 1}`} className="scroll-mt-4">
                  <b>[{i + 1}]</b> <a href={s.url} target="_blank" rel="noopener noreferrer" className="break-words">{s.title}</a>
                  <div className="mt-1 flex flex-wrap gap-2 text-xs text-muted"><CredibilityBadge level={s.credibility} /> retrieved {s.retrieved_at.slice(0, 10)}</div>
                </li>
              ))}
            </ol>
          </section>
          <section className="card p-5">
            <h2 className="font-serif text-xl">See something wrong?</h2>
            <form action="/api/corrections" method="post" className="mt-3 space-y-2">
              <input type="hidden" name="slug" value={person.slug} />
              <select name="kind" className="field" aria-label="Request type">
                <option value="correction">Correct a fact</option>
                <option value="removal">Request removal of information</option>
                <option value="claim_profile">This is me: claim this profile</option>
              </select>
              <textarea name="message" required maxLength={2000} className="field min-h-24" placeholder="What should change, and why?" aria-label="Message" />
              <input name="evidence_url" type="url" className="field" placeholder="Public source URL (optional)" aria-label="Evidence URL" />
              <input name="contact" maxLength={200} className="field" placeholder="How can we reach you? (optional, kept private)" aria-label="Contact" />
              <button className="btn w-full">Send to editors</button>
            </form>
          </section>
          <form action="/api/profiles" method="post"><input type="hidden" name="qid" value={person.wikidata_id ?? ""} /><button className="btn btn-ghost w-full">Refresh from sources</button></form>
        </aside>
      </div>
    </article>
  );
}
