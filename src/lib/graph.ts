import type { PersonRow, RelationshipRow, ClaimStatus } from "./repo";

/**
 * Knowledge graph built only from documented relationships (Wikidata P26/P22/P25/P40/P3373,
 * each with a source). People with an EthioBio profile link to it; others link to their public record.
 */
export interface GraphNode {
  id: string;            // Wikidata ID when known, else "p<personId>"
  label: string;
  labelAm?: string | null;
  slug?: string;         // set when the person has an EthioBio profile
  wikidataId?: string | null;
  category?: string | null;
}
export interface GraphEdge { from: string; to: string; relation: string; status: ClaimStatus }
export interface Graph { nodes: GraphNode[]; edges: GraphEdge[] }

const SYMMETRIC = new Set(["spouse", "sibling"]);
const STATUS_RANK: Record<string, number> = { verified: 0, reported: 1, unconfirmed: 2, disputed: 3, unavailable: 4 };

export function buildGraph(people: PersonRow[], rels: RelationshipRow[]): Graph {
  const nodes = new Map<string, GraphNode>();
  const byPersonId = new Map<number, string>();
  for (const p of people) {
    const id = p.wikidata_id ?? `p${p.id}`;
    nodes.set(id, { id, label: p.name_en, labelAm: p.name_am, slug: p.slug, wikidataId: p.wikidata_id, category: p.category });
    byPersonId.set(p.id, id);
  }
  const edges = new Map<string, GraphEdge>();
  for (const r of rels) {
    const self = byPersonId.get(r.person_id);
    if (!self) continue; // research files and unknown people never enter the graph
    const other = r.related_wikidata_id ?? `n:${r.related_name}`;
    if (other === self) continue;
    if (!nodes.has(other)) nodes.set(other, { id: other, label: r.related_name, wikidataId: r.related_wikidata_id });
    // Store parent links as parent -> child so both sides' records collapse into one edge.
    let from = self, to = other, relation = r.relation;
    if (r.relation === "father" || r.relation === "mother") { from = other; to = self; }
    else if (r.relation === "child") relation = "parent";
    const family = SYMMETRIC.has(relation) ? relation : "parent";
    const key = SYMMETRIC.has(relation) ? `${family}:${[from, to].sort().join("|")}` : `${family}:${from}>${to}`;
    const prev = edges.get(key);
    if (!prev) { edges.set(key, { from, to, relation, status: r.status }); continue; }
    // Both people record the same link: keep the stronger status and the more specific label.
    if ((STATUS_RANK[r.status] ?? 9) < (STATUS_RANK[prev.status] ?? 9)) prev.status = r.status;
    if (prev.relation === "parent" && relation !== "parent") prev.relation = relation;
  }
  // Keep only nodes that take part in at least one edge.
  const used = new Set([...edges.values()].flatMap((e) => [e.from, e.to]));
  return { nodes: [...nodes.values()].filter((n) => used.has(n.id)), edges: [...edges.values()] };
}

/** How an edge reads from one end: "father of", "spouse", ... */
export function edgeLabel(e: GraphEdge): string {
  if (e.relation === "father" || e.relation === "mother" || e.relation === "parent") return e.relation === "parent" ? "parent of" : `${e.relation} of`;
  return e.relation;
}

/** The person plus everyone directly connected to them. */
export function neighbourhood(g: Graph, centre: string): Graph {
  const edges = g.edges.filter((e) => e.from === centre || e.to === centre);
  const ids = new Set([centre, ...edges.flatMap((e) => [e.from, e.to])]);
  return { nodes: g.nodes.filter((n) => ids.has(n.id)), edges };
}

/** Split into connected groups, largest first. */
export function components(g: Graph): Graph[] {
  const adj = new Map<string, string[]>();
  for (const e of g.edges) { adj.set(e.from, [...(adj.get(e.from) ?? []), e.to]); adj.set(e.to, [...(adj.get(e.to) ?? []), e.from]); }
  const seen = new Set<string>();
  const out: Graph[] = [];
  for (const n of g.nodes) {
    if (seen.has(n.id)) continue;
    const ids = new Set<string>([n.id]);
    const stack = [n.id];
    while (stack.length) for (const m of adj.get(stack.pop()!) ?? []) if (!ids.has(m)) { ids.add(m); stack.push(m); }
    ids.forEach((i) => seen.add(i));
    out.push({ nodes: g.nodes.filter((x) => ids.has(x.id)), edges: g.edges.filter((e) => ids.has(e.from)) });
  }
  // Groups with more EthioBio profiles first, then bigger groups.
  const profiles = (c: Graph) => c.nodes.filter((x) => x.slug).length;
  return out.sort((a, b) => profiles(b) - profiles(a) || b.nodes.length - a.nodes.length);
}

export interface Placed extends GraphNode { x: number; y: number; depth: number }

/**
 * Radial layout: the centre (given, or the best-connected profile) in the middle,
 * then rings by distance. Deterministic, so server-rendered SVG is stable.
 */
export function radialLayout(g: Graph, centre?: string): { nodes: Placed[]; size: number } {
  const degree = (id: string) => g.edges.filter((e) => e.from === id || e.to === id).length;
  const root = centre ?? [...g.nodes].sort((a, b) => Number(!!b.slug) - Number(!!a.slug) || degree(b.id) - degree(a.id) || a.label.localeCompare(b.label))[0]?.id;
  if (!root) return { nodes: [], size: 0 };
  const depth = new Map<string, number>([[root, 0]]);
  const parent = new Map<string, string>();
  const queue = [root];
  while (queue.length) {
    const cur = queue.shift()!;
    for (const e of g.edges) {
      const next = e.from === cur ? e.to : e.to === cur ? e.from : null;
      if (next && !depth.has(next)) { depth.set(next, depth.get(cur)! + 1); parent.set(next, cur); queue.push(next); }
    }
  }
  const maxDepth = Math.max(0, ...depth.values());
  const ring = 150;
  const half = maxDepth * ring + 80;
  const angle = new Map<string, number>([[root, 0]]);
  const placed: Placed[] = [];
  for (let d = 0; d <= maxDepth; d++) {
    const level = g.nodes
      .filter((n) => depth.get(n.id) === d)
      .sort((a, b) => (angle.get(parent.get(a.id) ?? "") ?? 0) - (angle.get(parent.get(b.id) ?? "") ?? 0) || a.label.localeCompare(b.label));
    level.forEach((n, i) => {
      const a = d === 0 ? 0 : -Math.PI / 2 + (2 * Math.PI * i) / level.length + (d % 2 ? 0 : Math.PI / level.length);
      angle.set(n.id, a);
      placed.push({ ...n, depth: d, x: Math.round(half + Math.cos(a) * d * ring), y: Math.round(half + Math.sin(a) * d * ring) });
    });
  }
  return { nodes: placed, size: half * 2 };
}
