import { getDb, jsonParam, type Db } from "./db";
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

async function uniqueSlug(d: Db, name: string, wikidataId?: string | null): Promise<string> {
  const base = slugify(name);
  const taken = async (s: string) => !!(await d.get("SELECT 1 AS x FROM people WHERE slug = ?", [s]));
  if (!(await taken(base))) return base;
  if (wikidataId && !(await taken(`${base}-${wikidataId.toLowerCase()}`))) return `${base}-${wikidataId.toLowerCase()}`;
  for (let i = 2; ; i++) if (!(await taken(`${base}-${i}`))) return `${base}-${i}`;
}

/**
 * Save a whole researched profile in one transaction: person, sources,
 * claims and relationships are replaced together so a profile is never half-updated.
 */
export async function saveProfile(p: PersonInput, sources: SourceInput[], claims: ClaimInput[], rels: RelationshipInput[]): Promise<PersonRow> {
  const pid = await (await db()).tx(async (d) => {
    const J = jsonParam(d);
    const existing = p.wikidata_id ? await d.get<PersonRow>("SELECT * FROM people WHERE wikidata_id = ?", [p.wikidata_id]) : undefined;
    const vals = [p.name_en, p.name_am ?? null, JSON.stringify(p.aliases ?? []), p.description_en ?? null, p.description_am ?? null, p.category ?? null, p.image_url ?? null];
    let id: number;
    if (existing) {
      id = existing.id;
      await d.run(`UPDATE people SET name_en=?, name_am=?, aliases=${J}, description_en=?, description_am=?, category=?, image_url=?, updated_at=CURRENT_TIMESTAMP WHERE id=?`, [...vals, id]);
      for (const t of ["sources", "claims", "relationships"]) await d.run(`DELETE FROM ${t} WHERE person_id = ?`, [id]);
    } else {
      const slug = await uniqueSlug(d, p.name_en, p.wikidata_id);
      const r = await d.get<{ id: number }>(
        `INSERT INTO people (name_en, name_am, aliases, description_en, description_am, category, image_url, slug, wikidata_id, kind) VALUES (?,?,${J},?,?,?,?,?,?,?) RETURNING id`,
        [...vals, slug, p.wikidata_id ?? null, p.kind ?? "public_figure"],
      );
      id = r!.id;
    }
    const keyToId = new Map<string, number>();
    for (const s of sources) {
      await d.run(
        "INSERT INTO sources (person_id, url, title, publisher, source_type, language, credibility, excerpt) VALUES (?,?,?,?,?,?,?,?) ON CONFLICT (person_id, url) DO NOTHING",
        [id, s.url, s.title, s.publisher ?? null, s.source_type, s.language ?? null, s.credibility, s.excerpt ?? null],
      );
      const got = await d.get<{ id: number }>("SELECT id FROM sources WHERE person_id = ? AND url = ?", [id, s.url]);
      keyToId.set(s.key, got!.id);
    }
    const ids = (keys: string[]) => JSON.stringify([...new Set(keys.map((k) => keyToId.get(k)).filter((x) => x !== undefined))]);
    for (const c of claims)
      await d.run(`INSERT INTO claims (person_id, field, value, value_am, start_date, end_date, status, source_ids, note) VALUES (?,?,?,?,?,?,?,${J},?)`,
        [id, c.field, c.value, c.value_am ?? null, c.start_date ?? null, c.end_date ?? null, c.status, ids(c.sourceKeys), c.note ?? null]);
    for (const r of rels)
      await d.run(`INSERT INTO relationships (person_id, relation, related_name, related_wikidata_id, status, source_ids) VALUES (?,?,?,?,?,${J})`,
        [id, r.relation, r.related_name, r.related_wikidata_id ?? null, r.status, ids(r.sourceKeys)]);
    return id;
  });
  return (await getPersonById(pid))!;
}

export async function saveBiography(personId: number, language: string, content: string, method: string, model?: string | null) {
  await (await db()).tx(async (d) => {
    await d.run("DELETE FROM biographies WHERE person_id = ? AND language = ?", [personId, language]);
    await d.run("INSERT INTO biographies (person_id, language, content, method, model) VALUES (?,?,?,?,?)", [personId, language, content, method, model ?? null]);
  });
}

export const getPersonById = async (id: number) => (await db()).get<PersonRow>("SELECT * FROM people WHERE id = ?", [id]);
export const getPersonBySlug = async (slug: string) => (await db()).get<PersonRow>("SELECT * FROM people WHERE slug = ?", [slug]);

export async function getProfile(slug: string) {
  const person = await getPersonBySlug(slug);
  if (!person) return null;
  const d = await db();
  const q = <T,>(sql: string) => d.all<T>(sql, [person.id]);
  const [sources, claims, relationships, biographies] = await Promise.all([
    q<SourceRow>("SELECT * FROM sources WHERE person_id = ? ORDER BY id"),
    q<ClaimRow>("SELECT * FROM claims WHERE person_id = ? ORDER BY id"),
    q<RelationshipRow>("SELECT * FROM relationships WHERE person_id = ? ORDER BY id"),
    q<BiographyRow>("SELECT * FROM biographies WHERE person_id = ? ORDER BY language"),
  ]);
  return { person, sources, claims, relationships, biographies };
}
export type Profile = NonNullable<Awaited<ReturnType<typeof getProfile>>>;

/** Local matches by English/Amharic name or alias, spelling-tolerant. */
export async function findLocalPeople(query: string, limit = 10): Promise<PersonRow[]> {
  const { name } = stripTitles(query);
  if (!name) return [];
  const all = await (await db()).all<PersonRow>("SELECT * FROM people ORDER BY updated_at DESC LIMIT 2000");
  const qk = isEthiopic(name) ? name : foldLatin(name);
  return all
    .filter((p) => {
      const names = [p.name_en, p.name_am ?? "", ...JSON.parse(p.aliases || "[]")];
      return names.some((n: string) => (isEthiopic(name) ? n.includes(qk) : foldLatin(n).includes(qk)));
    })
    .slice(0, limit);
}

export async function listPeople(opts: { kind?: string; limit?: number; category?: string } = {}): Promise<PersonRow[]> {
  const where = ["kind = ?"]; const args: (string | number)[] = [opts.kind ?? "public_figure"];
  if (opts.category) { where.push("category = ?"); args.push(opts.category); }
  args.push(opts.limit ?? 24);
  return (await db()).all<PersonRow>(`SELECT * FROM people WHERE ${where.join(" AND ")} ORDER BY updated_at DESC LIMIT ?`, args);
}

export async function categoryCounts(): Promise<{ category: string; n: number }[]> {
  return (await db()).all("SELECT category, CAST(COUNT(*) AS INTEGER) AS n FROM people WHERE kind = 'public_figure' AND category IS NOT NULL GROUP BY category ORDER BY n DESC");
}

/* ---------- research files (people who are not documented public figures) ---------- */
export async function createResearchFile(name: string, nameAm?: string | null): Promise<PersonRow> {
  const d = await db();
  const slug = await uniqueSlug(d, `research ${name}`);
  const r = await d.get<{ id: number }>("INSERT INTO people (name_en, name_am, slug, kind, description_en) VALUES (?,?,?,?,?) RETURNING id",
    [name, nameAm ?? null, slug, "research_file", "Research file: identity not established. Not a published profile."]);
  return (await getPersonById(r!.id))!;
}

export async function addEvidence(personId: number, e: { url: string; title: string; claim: string; field?: string }) {
  await (await db()).tx(async (d) => {
    await d.run("INSERT INTO sources (person_id, url, title, source_type, credibility, excerpt) VALUES (?,?,?,?,?,?) ON CONFLICT (person_id, url) DO NOTHING",
      [personId, e.url, e.title || new URL(e.url).hostname, "manual", rateUrl(e.url), e.claim]);
    const s = await d.get<{ id: number }>("SELECT id FROM sources WHERE person_id = ? AND url = ?", [personId, e.url]);
    await d.run(`INSERT INTO claims (person_id, field, value, status, source_ids, note) VALUES (?,?,?,?,${jsonParam(d)},?)`,
      [personId, e.field || "note", e.claim, "unconfirmed", JSON.stringify([s!.id]), "Manually submitted; awaiting editorial review"]);
    await d.run("UPDATE people SET updated_at = CURRENT_TIMESTAMP WHERE id = ?", [personId]);
  });
}

/* ---------- corrections & editorial ---------- */
export async function addCorrection(c: { person_id?: number | null; kind: string; message: string; evidence_url?: string | null; contact?: string | null }) {
  await (await db()).run("INSERT INTO corrections (person_id, kind, message, evidence_url, contact) VALUES (?,?,?,?,?)",
    [c.person_id ?? null, c.kind, c.message, c.evidence_url ?? null, c.contact ?? null]);
}
export const listCorrections = async () =>
  (await db()).all<CorrectionRow & { name_en: string | null; slug: string | null }>(
    "SELECT c.*, p.name_en, p.slug FROM corrections c LEFT JOIN people p ON p.id = c.person_id ORDER BY c.created_at DESC LIMIT 200");
export const setCorrectionStatus = async (id: number, status: string) => (await db()).run("UPDATE corrections SET status = ? WHERE id = ?", [status, id]);
export const setClaimStatus = async (id: number, status: ClaimStatus) => (await db()).run("UPDATE claims SET status = ?, note = 'Status set by editor' WHERE id = ?", [status, id]);
export const setReviewStatus = async (personId: number, status: string) => (await db()).run("UPDATE people SET review_status = ? WHERE id = ?", [status, personId]);
export const deletePerson = async (personId: number) => (await db()).run("DELETE FROM people WHERE id = ?", [personId]);

export async function stats() {
  const d = await db();
  const one = async (sql: string) => (await d.get<{ n: number }>(sql.replace("COUNT(*) n", "CAST(COUNT(*) AS INTEGER) AS n")))!.n;
  const [people, sources, claims, verified, openCorrections, researchFiles] = await Promise.all([
    one("SELECT COUNT(*) n FROM people WHERE kind='public_figure'"),
    one("SELECT COUNT(*) n FROM sources"),
    one("SELECT COUNT(*) n FROM claims WHERE status != 'unavailable'"),
    one("SELECT COUNT(*) n FROM claims WHERE status = 'verified'"),
    one("SELECT COUNT(*) n FROM corrections WHERE status = 'open'"),
    one("SELECT COUNT(*) n FROM people WHERE kind='research_file'"),
  ]);
  return { people, sources, claims, verified, openCorrections, researchFiles };
}

/* ---------- knowledge graph ---------- */
/** Published profiles and their documented relationships (research files are never included). */
export async function graphData(): Promise<{ people: PersonRow[]; relationships: RelationshipRow[] }> {
  const d = await db();
  const [people, relationships] = await Promise.all([
    d.all<PersonRow>("SELECT * FROM people WHERE kind = 'public_figure' ORDER BY id LIMIT 5000"),
    d.all<RelationshipRow>("SELECT r.* FROM relationships r JOIN people p ON p.id = r.person_id WHERE p.kind = 'public_figure' ORDER BY r.id LIMIT 20000"),
  ]);
  return { people, relationships };
}
