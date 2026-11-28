import { describe, it, expect } from "vitest";
import { buildGraph, neighbourhood, components, radialLayout } from "@/lib/graph";
import type { PersonRow, RelationshipRow } from "@/lib/repo";

const person = (id: number, name: string, qid: string | null, kind = "public_figure"): PersonRow => ({
  id, slug: name.toLowerCase().replace(/ /g, "-"), name_en: name, name_am: null, aliases: "[]", description_en: null, description_am: null,
  category: "Music", wikidata_id: qid, image_url: null, kind, review_status: "unreviewed", created_at: "", updated_at: "",
});
let rid = 0;
const rel = (person_id: number, relation: string, related_name: string, related_wikidata_id: string | null, status: RelationshipRow["status"] = "reported"): RelationshipRow =>
  ({ id: ++rid, person_id, relation, related_name, related_wikidata_id, status, source_ids: "[1]" });

const people = [person(1, "Parent One", "Q1"), person(2, "Child Two", "Q2"), person(3, "Loner Three", "Q3"), person(4, "Research File", null, "research_file")];
const rels = [
  rel(1, "child", "Child Two", "Q2"),
  rel(2, "father", "Parent One", "Q1", "verified"), // same link, recorded from the other side
  rel(1, "spouse", "Outside Spouse", "Q50"),
  rel(3, "sibling", "Outside Sibling", "Q60"),
  rel(4, "spouse", "Someone Private", null), // research file: must never appear
];

describe("knowledge graph", () => {
  const g = buildGraph(people.filter((p) => p.kind === "public_figure"), rels);

  it("merges a link recorded by both people, keeping the stronger status and specific label", () => {
    const pc = g.edges.filter((e) => e.from === "Q1" && e.to === "Q2");
    expect(pc).toHaveLength(1);
    expect(pc[0].relation).toBe("father");
    expect(pc[0].status).toBe("verified");
    expect(g.edges).toHaveLength(3);
  });

  it("never includes research files or their relatives", () => {
    expect(g.nodes.some((n) => n.label === "Someone Private" || n.label === "Research File")).toBe(false);
  });

  it("marks which nodes have an EthioBio profile", () => {
    expect(g.nodes.find((n) => n.id === "Q2")?.slug).toBe("child-two");
    expect(g.nodes.find((n) => n.id === "Q50")?.slug).toBeUndefined();
  });

  it("finds a person's neighbourhood, including links recorded on other profiles", () => {
    const n = neighbourhood(g, "Q2");
    expect(n.nodes.map((x) => x.id).sort()).toEqual(["Q1", "Q2"]);
  });

  it("groups connected people and lays them out without overlaps", () => {
    const groups = components(g);
    expect(groups.map((c) => c.nodes.length)).toEqual([3, 2]);
    const { nodes, size } = radialLayout(groups[0]);
    expect(nodes[0].id).toBe("Q1"); // best-connected profile in the middle
    expect(new Set(nodes.map((n) => `${n.x},${n.y}`)).size).toBe(nodes.length);
    for (const n of nodes) { expect(n.x).toBeGreaterThan(0); expect(n.x).toBeLessThan(size); }
  });
});
