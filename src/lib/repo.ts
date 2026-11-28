import { getDb } from "./db";
import { rateUrl } from "./research/credibility";
import { slugify, foldLatin, isEthiopic, stripTitles } from "./names";

export type ClaimStatus = "verified" | "reported" | "unconfirmed" | "disputed" | "unavailable";

export interface PersonRow {
  id: number; slug: string; name_en: string; name_am: string | null; aliases: string;
  description_en: string | null; description_am: string | null; category: string | null;
  wikidata_id: string | null; image_url: string | null; kind: string; review_status: string;
  created_at: string; updated_at: string;
}
export interface SourceRow { id: number; person_id: number; url: string; title: string; publisher: string | null; source_type: string; language: string | null; credibility: string; excerpt: string | null; retrieved_at: string }
export interface ClaimRow { id: number; person_id: number; field: string; value: string; value_am: string | null; start_date: string | null; end_date: string | null; status: ClaimStatus; source_ids: string; note: string | null }
export interface RelationshipRow { id: number; person_id: number; relation: string; related_name: string; related_wikidata_id: string | null; status: ClaimStatus; source_ids: string }
export interface BiographyRow { id: number; person_id: number; language: string; content: string; method: string; model: string | null; created_at: string }
export interface CorrectionRow { id: number; person_id: number | null; kind: string; message: string; evidence_url: string | null; contact: string | null; status: string; created_at: string }

export interface PersonInput {
  name_en: string; name_am?: string | null; aliases?: string[]; description_en?: string | null; description_am?: string | null;
  category?: string | null; wikidata_id?: string | null; image_url?: string | null; kind?: "public_figure" | "research_file";
}
export interface SourceInput { key: string; url: string; title: string; publisher?: string; source_type: string; language?: string; credibility: string; excerpt?: string }
export interface ClaimInput { field: string; value: string; value_am?: string | null; start_date?: string | null; end_date?: string | null; status: ClaimStatus; sourceKeys: string[]; note?: string | null }
export interface RelationshipInput { relation: string; related_name: string; related_wikidata_id?: string | null; status: ClaimStatus; sourceKeys: string[] }

const db = () => getDb();

function uniqueSlug(name: string, wikidataId?: string | null): string {
  const base = slugify(name);
  const taken = (s: string) => !!db().prepare("SELECT 1 FROM people WHERE slug = ?").get(s);
  if (!taken(base)) return base;
  if (wikidataId && !taken(`${base}-${wikidataId.toLowerCase()}`)) return `${base}-${wikidataId.toLowerCase()}`;
  for (let i = 2; ; i++) if (!taken(`${base}-${i}`)) return `${base}-${i}`;
}

/**
 * Save a whole researched profile in one transaction: person, sources,
 * claims and relationships are replaced together so a profile is never half-updated.
 */
export function saveProfile(p: PersonInput, sources: SourceInput[], claims: ClaimInput[], rels: RelationshipInput[]): PersonRow {
  const d = db();
  d.exec("BEGIN");
  try {
    let row = p.wikidata_id ? (d.prepare("SELECT * FROM people WHERE wikidata_id = ?").get(p.wikidata_id) as PersonRow | undefined) : undefined;
    const vals = [p.name_en, p.name_am ?? null, JSON.stringify(p.aliases ?? []), p.description_en ?? null, p.description_am ?? null, p.category ?? null, p.image_url ?? null];
    if (row) {
      d.prepare("UPDATE people SET name_en=?, name_am=?, aliases=?, description_en=?, description_am=?, category=?, image_url=?, updated_at=datetime('now') WHERE id=?").run(...vals, row.id);
      for (const t of ["sources", "claims", "relationships"]) d.prepare(`DELETE FROM ${t} WHERE person_id = ?`).run(row.id);
    } else {
      const slug = uniqueSlug(p.name_en, p.wikidata_id);
      const r = d.prepare("INSERT INTO people (name_en, name_am, aliases, description_en, description_am, category, image_url, slug, wikidata_id, kind) VALUES (?,?,?,?,?,?,?,?,?,?)")
        .run(...vals, slug, p.wikidata_id ?? null, p.kind ?? "public_figure");
      row = { id: Number(r.lastInsertRowid) } as PersonRow;
    }
    const pid = row.id;
    const keyToId = new Map<string, number>();
    const ins = d.prepare("INSERT OR IGNORE INTO sources (person_id, url, title, publisher, source_type, language, credibility, excerpt) VALUES (?,?,?,?,?,?,?,?)");
    for (const s of sources) {
      ins.run(pid, s.url, s.title, s.publisher ?? null, s.source_type, s.language ?? null, s.credibility, s.excerpt ?? null);
      const got = d.prepare("SELECT id FROM sources WHERE person_id = ? AND url = ?").get(pid, s.url) as { id: number };
      keyToId.set(s.key, got.id);
    }
    const ids = (keys: string[]) => JSON.stringify([...new Set(keys.map((k) => keyToId.get(k)).filter((x) => x !== undefined))]);
    const insC = d.prepare("INSERT INTO claims (person_id, field, value, value_am, start_date, end_date, status, source_ids, note) VALUES (?,?,?,?,?,?,?,?,?)");
    for (const c of claims) insC.run(pid, c.field, c.value, c.value_am ?? null, c.start_date ?? null, c.end_date ?? null, c.status, ids(c.sourceKeys), c.note ?? null);
    const insR = d.prepare("INSERT INTO relationships (person_id, relation, related_name, related_wikidata_id, status, source_ids) VALUES (?,?,?,?,?,?)");
    for (const r of rels) insR.run(pid, r.relation, r.related_name, r.related_wikidata_id ?? null, r.status, ids(r.sourceKeys));
    d.exec("COMMIT");
    return getPersonById(pid)!;
  } catch (e) {
    d.exec("ROLLBACK");
    throw e;
  }
}

export function saveBiography(personId: number, language: string, content: string, method: string, model?: string | null) {
  db().prepare("DELETE FROM biographies WHERE person_id = ? AND language = ?").run(personId, language);
  db().prepare("INSERT INTO biographies (person_id, language, content, method, model) VALUES (?,?,?,?,?)").run(personId, language, content, method, model ?? null);
}

export const getPersonById = (id: number) => db().prepare("SELECT * FROM people WHERE id = ?").get(id) as PersonRow | undefined;
export const getPersonBySlug = (slug: string) => db().prepare("SELECT * FROM people WHERE slug = ?").get(slug) as PersonRow | undefined;

export function getProfile(slug: string) {
  const person = getPersonBySlug(slug);
  if (!person) return null;
  const q = <T,>(sql: string) => db().prepare(sql).all(person.id) as unknown as T[];
  return {
    person,
    sources: q<SourceRow>("SELECT * FROM sources WHERE person_id = ? ORDER BY id"),
    claims: q<ClaimRow>("SELECT * FROM claims WHERE person_id = ? ORDER BY id"),
    relationships: q<RelationshipRow>("SELECT * FROM relationships WHERE person_id = ? ORDER BY id"),
    biographies: q<BiographyRow>("SELECT * FROM biographies WHERE person_id = ? ORDER BY language"),
  };
}
export type Profile = NonNullable<ReturnType<typeof getProfile>>;

/** Local matches by English/Amharic name or alias, spelling-tolerant. */
export function findLocalPeople(query: string, limit = 10): PersonRow[] {
  const { name } = stripTitles(query);
  if (!name) return [];
  const all = db().prepare("SELECT * FROM people ORDER BY updated_at DESC LIMIT 2000").all() as unknown as PersonRow[];
  const qk = isEthiopic(name) ? name : foldLatin(name);
  return all
    .filter((p) => {
      const names = [p.name_en, p.name_am ?? "", ...JSON.parse(p.aliases || "[]")];
      return names.some((n: string) => (isEthiopic(name) ? n.includes(qk) : foldLatin(n).includes(qk)));
    })
    .slice(0, limit);
}

export function listPeople(opts: { kind?: string; limit?: number; category?: string } = {}): PersonRow[] {
  const where = ["kind = ?"]; const args: (string | number)[] = [opts.kind ?? "public_figure"];
  if (opts.category) { where.push("category = ?"); args.push(opts.category); }
  args.push(opts.limit ?? 24);
  return db().prepare(`SELECT * FROM people WHERE ${where.join(" AND ")} ORDER BY updated_at DESC LIMIT ?`).all(...args) as unknown as PersonRow[];
}

export function categoryCounts(): { category: string; n: number }[] {
  return db().prepare("SELECT category, COUNT(*) n FROM people WHERE kind = 'public_figure' AND category IS NOT NULL GROUP BY category ORDER BY n DESC").all() as unknown as { category: string; n: number }[];
}

/* ---------- research files (people who are not documented public figures) ---------- */
export function createResearchFile(name: string, nameAm?: string | null): PersonRow {
  const slug = uniqueSlug(`research ${name}`);
  const r = db().prepare("INSERT INTO people (name_en, name_am, slug, kind, description_en) VALUES (?,?,?,?,?)")
    .run(name, nameAm ?? null, slug, "research_file", "Research file: identity not established. Not a published profile.");
  return getPersonById(Number(r.lastInsertRowid))!;
}

export function addEvidence(personId: number, e: { url: string; title: string; claim: string; field?: string }) {
  const d = db();

  d.prepare("INSERT OR IGNORE INTO sources (person_id, url, title, source_type, credibility, excerpt) VALUES (?,?,?,?,?,?)")
    .run(personId, e.url, e.title || new URL(e.url).hostname, "manual", rateUrl(e.url), e.claim);
  const s = d.prepare("SELECT id FROM sources WHERE person_id = ? AND url = ?").get(personId, e.url) as { id: number };
  d.prepare("INSERT INTO claims (person_id, field, value, status, source_ids, note) VALUES (?,?,?,?,?,?)")
    .run(personId, e.field || "note", e.claim, "unconfirmed", JSON.stringify([s.id]), "Manually submitted; awaiting editorial review");
  d.prepare("UPDATE people SET updated_at = datetime('now') WHERE id = ?").run(personId);
}

/* ---------- corrections & editorial ---------- */
export function addCorrection(c: { person_id?: number | null; kind: string; message: string; evidence_url?: string | null; contact?: string | null }) {
  db().prepare("INSERT INTO corrections (person_id, kind, message, evidence_url, contact) VALUES (?,?,?,?,?)")
    .run(c.person_id ?? null, c.kind, c.message, c.evidence_url ?? null, c.contact ?? null);
}
export const listCorrections = () =>
  db().prepare("SELECT c.*, p.name_en, p.slug FROM corrections c LEFT JOIN people p ON p.id = c.person_id ORDER BY c.created_at DESC LIMIT 200").all() as unknown as (CorrectionRow & { name_en: string | null; slug: string | null })[];
export const setCorrectionStatus = (id: number, status: string) => db().prepare("UPDATE corrections SET status = ? WHERE id = ?").run(status, id);
export const setClaimStatus = (id: number, status: ClaimStatus) => db().prepare("UPDATE claims SET status = ?, note = 'Status set by editor' WHERE id = ?").run(status, id);
export const setReviewStatus = (personId: number, status: string) => db().prepare("UPDATE people SET review_status = ? WHERE id = ?").run(status, personId);
export const deletePerson = (personId: number) => db().prepare("DELETE FROM people WHERE id = ?").run(personId);

export function stats() {
  const one = (sql: string) => (db().prepare(sql).get() as { n: number }).n;
  return {
    people: one("SELECT COUNT(*) n FROM people WHERE kind='public_figure'"),
    sources: one("SELECT COUNT(*) n FROM sources"),
    claims: one("SELECT COUNT(*) n FROM claims WHERE status != 'unavailable'"),
    verified: one("SELECT COUNT(*) n FROM claims WHERE status = 'verified'"),
    openCorrections: one("SELECT COUNT(*) n FROM corrections WHERE status = 'open'"),
    researchFiles: one("SELECT COUNT(*) n FROM people WHERE kind='research_file'"),
  };
}
