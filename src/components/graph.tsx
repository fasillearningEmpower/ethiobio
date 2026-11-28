import Link from "next/link";
import { radialLayout, type Graph } from "@/lib/graph";
import { STATUS_INFO } from "@/components/ui";

const short = (s: string, n = 20) => (s.length > n ? `${s.slice(0, n - 1)}…` : s);
const radius = (n: { depth: number }) => (n.depth === 0 ? 34 : 26);
const directed = (r: string) => !(r === "spouse" || r === "sibling");
/** Stop the line at the edge of the target circle so the arrowhead shows. */
const arrowGap = (a: { x: number; y: number }, b: { x: number; y: number; depth: number }) => {
  const len = Math.hypot(b.x - a.x, b.y - a.y) || 1;
  return (radius(b) + 4) / len;
};
const initials = (s: string) => s.split(/\s+/).filter(Boolean).slice(0, 2).map((w) => w[0]).join("").toUpperCase();

/**
 * Server-rendered SVG relationship map. Solid lines are verified links, dashed lines are
 * reported ones. Green nodes have an EthioBio profile; ivory nodes link to their public record.
 */
export function RelationshipGraph({ graph, centre, title }: { graph: Graph; centre?: string; title: string }) {
  const { nodes, size } = radialLayout(graph, centre);
  if (!nodes.length) return null;
  const at = new Map(nodes.map((n) => [n.id, n]));
  // Fit the frame to the drawn people and their names (wider than tall for long names).
  const pad = { x: 95, top: 75, bottom: 70 };
  const minX = Math.min(...nodes.map((n) => n.x)) - pad.x, maxX = Math.max(...nodes.map((n) => n.x)) + pad.x;
  const minY = Math.min(...nodes.map((n) => n.y)) - pad.top, maxY = Math.max(...nodes.map((n) => n.y)) + pad.bottom;
  const vb = `${minX} ${minY} ${maxX - minX} ${maxY - minY}`;
  const href = (n: (typeof nodes)[number]) =>
    n.slug ? `/people/${n.slug}` : n.wikidataId ? `/search?q=${encodeURIComponent(n.label)}` : undefined;
  return (
    <figure className="m-0">
      <svg viewBox={vb} role="img" aria-label={title} className="h-auto w-full max-w-[560px]" style={{ maxHeight: 560 }}>
        <title>{title}</title>
        <defs>
          <marker id="eb-arrow" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto-start-reverse">
            <path d="M0 0 L10 5 L0 10 z" fill="var(--green-700)" />
          </marker>
        </defs>
        {graph.edges.map((e, i) => {
          const a = at.get(e.from), b = at.get(e.to);
          if (!a || !b) return null;
          return <line key={i} x1={a.x} y1={a.y} x2={b.x - (b.x - a.x) * arrowGap(a, b)} y2={b.y - (b.y - a.y) * arrowGap(a, b)} markerEnd={directed(e.relation) ? "url(#eb-arrow)" : undefined} stroke="var(--green-700)" strokeOpacity={0.55} strokeWidth={2.5} strokeDasharray={e.status === "verified" ? undefined : "7 6"} />;
        })}
        {nodes.map((n) => {
          const r = radius(n);
          // Names go on the outer side of the circle, away from the lines.
          const above = n.y < size / 2 - 1;
          const nameY = above ? n.y - r - (n.labelAm ? 28 : 10) : n.y + r + 18;
          const body = (
            <g>
              <circle cx={n.x} cy={n.y} r={r} fill={n.slug ? "var(--green-800)" : "var(--ivory)"} stroke={n.slug ? "var(--gold-400)" : "var(--line)"} strokeWidth={n.depth === 0 ? 4 : 2} />
              <text x={n.x} y={n.y + 5} textAnchor="middle" fontSize={n.depth === 0 ? 17 : 14} fontWeight={700} fill={n.slug ? "#fff" : "var(--green-800)"}>{initials(n.label)}</text>
              <text x={n.x} y={nameY} textAnchor="middle" fontSize={14} fontWeight={600} fill="var(--ink)" paintOrder="stroke" stroke="var(--paper)" strokeWidth={5}>{short(n.label)}</text>
              {n.labelAm && <text x={n.x} y={nameY + 17} textAnchor="middle" fontSize={13} fill="var(--muted)" paintOrder="stroke" stroke="var(--paper)" strokeWidth={5}>{short(n.labelAm)}</text>}
            </g>
          );
          const link = href(n);
          return link ? <Link key={n.id} href={link} aria-label={n.label}>{body}</Link> : <g key={n.id}>{body}</g>;
        })}
        {graph.edges.map((e, i) => {
          const p = at.get(e.from), q = at.get(e.to);
          if (!p || !q) return null;
          // Inner end first; the label sits a little past halfway, clear of the inner person's name.
          const [a, b] = p.depth <= q.depth ? [p, q] : [q, p];
          const len = Math.hypot(b.x - a.x, b.y - a.y) || 1;
          const t = (radius(a) + (len - radius(a) - radius(b)) * 0.62) / len;
          return (
            <text key={`l${i}`} x={a.x + (b.x - a.x) * t} y={a.y + (b.y - a.y) * t + 4} textAnchor="middle" fontSize={13} fill="var(--muted)" paintOrder="stroke" stroke="var(--paper)" strokeWidth={6}>{e.relation}</text>
          );
        })}
      </svg>
      <figcaption className="mt-2 flex flex-wrap gap-x-4 gap-y-1 text-xs text-muted">
        <span><span className="inline-block h-3 w-3 rounded-full border-2 border-gold-400 bg-green-800 align-middle" /> EthioBio profile</span>
        <span><span className="inline-block h-3 w-3 rounded-full border border-line bg-ivory align-middle" /> Public record only</span>
        <span>Solid line: {STATUS_INFO.verified.label} · dashed: {STATUS_INFO.reported.label}</span>
        <span>Arrows point from parent to child</span>
      </figcaption>
    </figure>
  );
}
