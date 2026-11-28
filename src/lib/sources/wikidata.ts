import { getJson } from "../http";

const API = "https://www.wikidata.org/w/api.php";

export interface WdSearchHit { id: string; label: string; description?: string; aliases?: string[] }

export async function searchWikidata(q: string, lang: "en" | "am", limit = 7): Promise<WdSearchHit[]> {
  const data = await getJson<{ search?: { id: string; label?: string; description?: string; aliases?: string[] }[] }>(
    `${API}?${new URLSearchParams({ action: "wbsearchentities", search: q, language: lang, uselang: lang, type: "item", limit: String(limit), format: "json" })}`,
  );
  return (data.search ?? []).map((h) => ({ id: h.id, label: h.label ?? h.id, description: h.description, aliases: h.aliases }));
}

/* ---------- entity model (only what EthioBio uses) ---------- */
export interface WdSnakValue {
  type: string;
  value: unknown;
}
export interface WdReference { snaks: Record<string, { datavalue?: WdSnakValue }[]> }
export interface WdStatement {
  rank: "preferred" | "normal" | "deprecated";
  mainsnak: { snaktype: string; datavalue?: WdSnakValue };
  qualifiers?: Record<string, { datavalue?: WdSnakValue }[]>;
  references?: WdReference[];
}
export interface WdEntity {
  id: string;
  missing?: string;
  labels?: Record<string, { value: string }>;
  descriptions?: Record<string, { value: string }>;
  aliases?: Record<string, { value: string }[]>;
  claims?: Record<string, WdStatement[]>;
  sitelinks?: Record<string, { title: string }>;
}

export async function getEntities(ids: string[], props = "labels|descriptions|aliases|claims|sitelinks"): Promise<Record<string, WdEntity>> {
  const out: Record<string, WdEntity> = {};
  const unique = [...new Set(ids)].filter((id) => /^Q\d+$/.test(id));
  for (let i = 0; i < unique.length; i += 50) {
    const chunk = unique.slice(i, i + 50);
    const data = await getJson<{ entities?: Record<string, WdEntity> }>(
      `${API}?${new URLSearchParams({ action: "wbgetentities", ids: chunk.join("|"), props, languages: "en|am", sitefilter: "enwiki|amwiki", format: "json" })}`,
      { ttlMs: 7 * 24 * 3600 * 1000 },
    );
    Object.assign(out, data.entities ?? {});
  }
  return out;
}

export const label = (e: WdEntity | undefined, lang: "en" | "am" = "en") =>
  e?.labels?.[lang]?.value ?? (lang === "en" ? e?.labels?.am?.value : undefined);

/** Item IDs referenced by a property (non-deprecated). */
export function itemValues(e: WdEntity, prop: string): string[] {
  return (e.claims?.[prop] ?? [])
    .filter((s) => s.rank !== "deprecated" && s.mainsnak.datavalue?.type === "wikibase-entityid")
    .map((s) => (s.mainsnak.datavalue!.value as { id: string }).id);
}

/** Wikidata time -> "1973-04-18" / "1973" depending on precision. */
export function formatTime(v: unknown): string | undefined {
  const t = v as { time?: string; precision?: number } | undefined;
  if (!t?.time) return undefined;
  const m = /^([+-])(\d+)-(\d\d)-(\d\d)/.exec(t.time);
  if (!m) return undefined;
  const year = (m[1] === "-" ? "-" : "") + String(Number(m[2]));
  if ((t.precision ?? 11) <= 9) return year;
  if (t.precision === 10) return `${year}-${m[3]}`;
  return `${year}-${m[3]}-${m[4]}`;
}

/** External reference URLs (P854) on a statement, ignoring "imported from Wikimedia project" (P143). */
export function referenceUrls(s: WdStatement): string[] {
  const urls: string[] = [];
  for (const r of s.references ?? []) {
    for (const snak of r.snaks.P854 ?? []) if (typeof snak.datavalue?.value === "string") urls.push(snak.datavalue.value);
  }
  return [...new Set(urls)];
}

export function hasOnlyWikimediaImportRefs(s: WdStatement): boolean {
  const refs = s.references ?? [];
  return refs.length === 0 || refs.every((r) => Object.keys(r.snaks).every((p) => p === "P143" || p === "P4656" || p === "P813"));
}

export function qualifierTime(s: WdStatement, prop: string): string | undefined {
  return formatTime(s.qualifiers?.[prop]?.[0]?.datavalue?.value);
}

export function commonsImageUrl(file: string, width = 400) {
  return `https://commons.wikimedia.org/wiki/Special:FilePath/${encodeURIComponent(file.replace(/ /g, "_"))}?width=${width}`;
}
