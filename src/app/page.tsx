import Link from "next/link";
import { SearchBox, Avatar } from "@/components/ui";
import { listPeople, categoryCounts, stats } from "@/lib/repo";
import { connectorStatus } from "@/lib/config";

export const dynamic = "force-dynamic";

const STARTERS = ["Haile Gebrselassie", "Aster Aweke", "Aklilu Lemma", "Tsegaye Gabre-Medhin", "Tilahun Gessesse", "Sahle-Work Zewde", "Gebisa Ejeta", "Mulatu Astatke"];

export default async function Home() {
  const people = await listPeople({ limit: 8 });
  const cats = await categoryCounts();
  const s = await stats();
  return (
    <>
      <section className="rounded-3xl bg-green-800 px-5 py-10 text-white sm:px-12 sm:py-16">
        <p className="eyebrow !text-gold-400">Ethiopian people · የኢትዮጵያ ሰዎች · Ethiopia &amp; diaspora</p>
        <h1 className="mt-3 max-w-3xl font-serif text-4xl leading-tight sm:text-6xl">Discover the People. Understand Their Stories.</h1>
        <p className="mt-4 max-w-2xl text-[#d5e5d9]">Search in English or Amharic. Every fact on EthioBio links to its public source and carries a clear verification label.</p>
        <SearchBox big />
        <p className="mt-4 text-sm text-[#bcd3c3]">
          Try:{" "}
          {STARTERS.map((n, i) => (
            <span key={n}>
              {i > 0 && " · "}
              <Link className="text-gold-400" href={`/search?q=${encodeURIComponent(n)}`}>{n}</Link>
            </span>
          ))}
        </p>
      </section>

      <section className="mt-6 grid grid-cols-2 gap-3 sm:grid-cols-4">
        {[["Profiles", s.people], ["Sources cited", s.sources], ["Facts recorded", s.claims], ["Verified facts", s.verified]].map(([k, v]) => (
          <div key={k as string} className="card p-4"><div className="font-serif text-3xl text-green-800">{v}</div><div className="text-sm text-muted">{k}</div></div>
        ))}
      </section>

      {people.length > 0 && (
        <section className="mt-10">
          <div className="flex items-baseline justify-between"><h2 className="font-serif text-2xl">Recently researched</h2><Link href="/people">Browse all →</Link></div>
          <div className="mt-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
            {people.map((p) => (
              <Link key={p.id} href={`/people/${p.slug}`} className="card flex gap-3 p-4 text-ink no-underline hover:border-gold-400">
                <Avatar name={p.name_en} image={p.image_url} />
                <div className="min-w-0"><div className="eyebrow">{p.category}</div><div className="font-semibold">{p.name_en}</div>{p.name_am && <div className="text-sm text-muted">{p.name_am}</div>}</div>
              </Link>
            ))}
          </div>
          {cats.length > 0 && <p className="mt-4 flex flex-wrap gap-2">{cats.map((c) => <Link key={c.category} href={`/people?category=${encodeURIComponent(c.category)}`} className="rounded-full border border-line bg-paper px-3 py-1 text-sm no-underline">{c.category} · {c.n}</Link>)}</p>}
        </section>
      )}

      <section className="mt-10 grid gap-4 md:grid-cols-2">
        <div className="card p-5">
          <h2 className="font-serif text-xl">Source connections</h2>
          <ul className="mt-3 space-y-2 text-sm">
            {connectorStatus().map((c) => (
              <li key={c.name} className="flex items-start justify-between gap-3">
                <span><b>{c.name}</b><br /><span className="text-muted">{c.note}</span></span>
                <span className={`shrink-0 rounded-full px-2 py-0.5 text-xs font-bold ${c.status === "live" ? "bg-emerald-50 text-emerald-800" : c.status === "needs key" ? "bg-amber-50 text-amber-800" : "bg-stone-100 text-stone-600"}`}>{c.status}</span>
              </li>
            ))}
          </ul>
        </div>
        <div className="card p-5">
          <h2 className="font-serif text-xl">Our standard</h2>
          <p className="mt-3 text-sm leading-6">EthioBio profiles documented public figures and people who choose to share a professional biography. We never publish private addresses, contact details, private family information or sensitive personal data. Every fact is labelled <b>Verified</b>, <b>Reported</b>, <b>Unconfirmed</b>, <b>Disputed</b> or <b>Unavailable</b>.</p>
          <Link href="/methodology" className="btn btn-ghost mt-4">How we verify</Link>
        </div>
      </section>
    </>
  );
}
