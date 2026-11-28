import Link from "next/link";
import type { Metadata } from "next";
import { graphData } from "@/lib/repo";
import { buildGraph, components } from "@/lib/graph";
import { RelationshipGraph } from "@/components/graph";

export const dynamic = "force-dynamic";
export const metadata: Metadata = {
  title: "Connections",
  description: "Publicly documented family relationships between notable Ethiopians, each one sourced.",
  alternates: { canonical: "/connections" },
};

export default async function Connections() {
  const { people, relationships } = await graphData();
  const graph = buildGraph(people, relationships);
  const groups = components(graph);
  const linked = groups.filter((g) => g.nodes.filter((n) => n.slug).length > 1);
  const single = groups.filter((g) => g.nodes.filter((n) => n.slug).length <= 1);
  return (
    <div className="mt-2">
      <h1 className="font-serif text-3xl">Connections</h1>
      <p className="mt-2 max-w-2xl text-muted">
        Family relationships between the people on EthioBio, drawn only from public records that cite a source. Nothing here is inferred from shared names.
        Tap a person to open their profile. <Link href="/methodology">How we verify</Link>
      </p>
      <p className="mt-3 text-sm text-muted">
        {graph.edges.length} documented {graph.edges.length === 1 ? "relationship" : "relationships"} · {graph.nodes.filter((n) => n.slug).length} profiles connected
      </p>
      {!groups.length && (
        <p className="card mt-6 p-5 text-muted">No documented relationships yet. They appear here as profiles are built. <Link href="/people">Browse people</Link></p>
      )}
      {linked.length > 0 && (
        <section className="mt-6">
          <h2 className="font-serif text-xl">Linked profiles</h2>
          <div className="mt-3 grid gap-4 lg:grid-cols-2">
            {linked.map((g, i) => (
              <div key={i} className="card p-4"><RelationshipGraph graph={g} title={`Connection group ${i + 1}`} /></div>
            ))}
          </div>
        </section>
      )}
      {single.length > 0 && (
        <section className="mt-8">
          <h2 className="font-serif text-xl">Families of individual profiles</h2>
          <div className="mt-3 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {single.map((g, i) => {
              const owner = g.nodes.find((n) => n.slug);
              return (
                <div key={i} className="card p-4">
                  {owner && <Link href={`/people/${owner.slug}`} className="font-semibold">{owner.label}</Link>}
                  <RelationshipGraph graph={g} centre={owner?.id} title={`Documented relationships of ${owner?.label ?? "this person"}`} />
                </div>
              );
            })}
          </div>
        </section>
      )}
    </div>
  );
}
