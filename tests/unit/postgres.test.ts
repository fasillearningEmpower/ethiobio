import fs from "node:fs";
import path from "node:path";
import { PGlite } from "@electric-sql/pglite";
import { pgliteDb, setDbForTests } from "@/lib/db";
import { pipelineSuite } from "./pipeline.shared";

/**
 * The same pipeline against a real PostgreSQL engine (PGlite, in-process),
 * using the exact supabase/schema.sql that runs in production. pgvector
 * isn't bundled with PGlite, so the extension and embedding column are skipped here.
 */
pipelineSuite(async () => {
  const schema = fs
    .readFileSync(path.join(__dirname, "../../supabase/schema.sql"), "utf8")
    .split("\n")
    .filter((l) => !/vector/i.test(l))
    .join("\n");
  const pg = new PGlite();
  await pg.exec(schema);
  setDbForTests(pgliteDb(pg as never));
});

import { describe, it, expect } from "vitest";
import { getDb } from "@/lib/db";
import { stats, categoryCounts, listPeople, addCorrection, listCorrections, graphData } from "@/lib/repo";

describe("postgres row shapes", () => {
  it("runs on Postgres and returns the same types as SQLite", async () => {
    expect((await getDb()).dialect).toBe("pg");
    const s = await stats();
    expect(typeof s.people).toBe("number");
    expect(s.people).toBeGreaterThan(0);
    const cats = await categoryCounts();
    expect(typeof cats[0].n).toBe("number");
    const [p] = await listPeople();
    expect(typeof p.id).toBe("number");
    expect(p.updated_at).toMatch(/^\d{4}-\d\d-\d\d \d\d:\d\d:\d\d$/);
    expect(Array.isArray(JSON.parse(p.aliases))).toBe(true);
    await addCorrection({ person_id: p.id, kind: "correction", message: "Birth year is wrong" });
    expect((await listCorrections())[0].slug).toBe(p.slug);
    const g = await graphData();
    expect(g.relationships.length).toBeGreaterThan(0);
    expect(typeof g.relationships[0].person_id).toBe("number");
  });
});
