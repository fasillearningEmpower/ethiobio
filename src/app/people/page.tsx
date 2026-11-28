import Link from "next/link";
import type { Metadata } from "next";
import { listPeople, categoryCounts } from "@/lib/repo";
import { Avatar } from "@/components/ui";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "Browse people" };

export default async function People({ searchParams }: { searchParams: Promise<{ category?: string }> }) {
  const { category } = await searchParams;
  const people = await listPeople({ limit: 200, category });
  const cats = await categoryCounts();
  return (
    <div className="mt-2">
      <h1 className="font-serif text-3xl">Browse people{category ? ` · ${category}` : ""}</h1>
      <p className="mt-3 flex flex-wrap gap-2">
        <Link href="/people" className={`rounded-full border px-3 py-1 text-sm no-underline ${!category ? "border-green-700 bg-green-800 text-white" : "border-line bg-paper"}`}>All</Link>
        {cats.map((c) => <Link key={c.category} href={`/people?category=${encodeURIComponent(c.category)}`} className={`rounded-full border px-3 py-1 text-sm no-underline ${category === c.category ? "border-green-700 bg-green-800 text-white" : "border-line bg-paper"}`}>{c.category} · {c.n}</Link>)}
      </p>
      <div className="mt-6 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
        {people.map((p) => (
          <Link key={p.id} href={`/people/${p.slug}`} className="card flex gap-3 p-4 text-ink no-underline hover:border-gold-400">
            <Avatar name={p.name_en} image={p.image_url} />
            <div className="min-w-0"><div className="eyebrow">{p.category}</div><div className="font-semibold">{p.name_en}</div>{p.name_am && <div className="text-sm text-muted">{p.name_am}</div>}<div className="mt-1 line-clamp-2 text-sm text-muted">{p.description_en}</div></div>
          </Link>
        ))}
        {!people.length && <p className="text-muted">No profiles yet. <Link href="/">Search for someone</Link> to build the first one.</p>}
      </div>
    </div>
  );
}
