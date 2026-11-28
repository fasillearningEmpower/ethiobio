import {
  getEntities, itemValues, label, formatTime, referenceUrls, qualifierTime, commonsImageUrl,
  type WdEntity, type WdStatement,
} from "../sources/wikidata";
import { getWikipediaIntro, type WikiHit } from "../sources/wikipedia";
import { saveProfile, type ClaimInput, type ClaimStatus, type RelationshipInput, type SourceInput, type PersonRow } from "../repo";
import { rateUrl } from "./credibility";
import { writeBiographies } from "./biography";

/** Facts EthioBio extracts. Religion, ethnicity and similar sensitive attributes are deliberately excluded. */
export const FIELDS: { prop: string; field: string; kind: "time" | "item"; single?: boolean }[] = [
  { prop: "P569", field: "birth_date", kind: "time", single: true },
  { prop: "P19", field: "birth_place", kind: "item", single: true },
  { prop: "P570", field: "death_date", kind: "time", single: true },
  { prop: "P20", field: "death_place", kind: "item", single: true },
  { prop: "P27", field: "citizenship", kind: "item" },
  { prop: "P106", field: "occupation", kind: "item" },
  { prop: "P69", field: "education", kind: "item" },
  { prop: "P108", field: "employer", kind: "item" },
  { prop: "P39", field: "position", kind: "item" },
  { prop: "P463", field: "member_of", kind: "item" },
  { prop: "P54", field: "team", kind: "item" },
  { prop: "P166", field: "award", kind: "item" },
  { prop: "P800", field: "notable_work", kind: "item" },
  { prop: "P102", field: "political_party", kind: "item" },
];
/** Relationships, published only when documented in Wikidata AND the relative has their own record. */
export const RELATIONS: Record<string, string> = { P26: "spouse", P22: "father", P25: "mother", P40: "child", P3373: "sibling" };
/** Fields where missing data is worth saying out loud. */
const EXPECTED = ["birth_date", "birth_place", "occupation", "education"];

export const FIELD_LABELS: Record<string, string> = {
  birth_date: "Born", birth_place: "Place of birth", death_date: "Died", death_place: "Place of death",
  citizenship: "Citizenship", occupation: "Occupation", education: "Education", employer: "Employer",
  position: "Position held", member_of: "Member of", team: "Team", award: "Award", notable_work: "Notable work",
  political_party: "Political party", note: "Note",
};

const CATEGORY_RULES: [RegExp, string][] = [
  [/athlet|runner|footballer|cyclist|boxer|sport|marathon|olympi/i, "Sports"],
  [/singer|musician|composer|songwriter|instrumentalist|music/i, "Music"],
  [/writer|poet|novelist|playwright|author|journalist/i, "Literature & Media"],
  [/actor|actress|film|director|painter|artist|sculptor|photographer/i, "Arts & Film"],
  [/politician|diplomat|minister|president|emperor|monarch|civil servant|judge|lawyer|military|officer|general/i, "Government & Public Service"],
  [/scientist|physician|engineer|researcher|biologist|chemist|physicist|mathematician|scholar|professor|economist|historian|academic/i, "Science & Academia"],
  [/business|entrepreneur|executive|banker|investor/i, "Business"],
  [/priest|bishop|pastor|theologian|religious|cleric|patriarch|monk/i, "Faith & Community"],
  [/activist|philanthrop|humanitarian/i, "Civil Society"],
];
export function categorise(occupations: string[]): string {
  // Occupations are checked in their recorded order, so the primary one decides.
  for (const o of occupations) for (const [re, cat] of CATEGORY_RULES) if (re.test(o)) return cat;
  return "Public Life";
}

const live = (e: WdEntity, prop: string) => (e.claims?.[prop] ?? []).filter((s) => s.rank !== "deprecated");

export interface BuildResult { person: PersonRow; claims: number; sources: number }

/** Research a documented person from Wikidata + Wikipedia and store a cited profile. */
export async function buildProfileFromWikidata(qid: string): Promise<BuildResult> {
  if (!/^Q\d+$/.test(qid)) throw new Error("Invalid Wikidata ID");
  const e = (await getEntities([qid]))[qid];
  if (!e || e.missing !== undefined) throw new Error("Wikidata record not found");
  if (!itemValues(e, "P31").includes("Q5")) throw new Error("This Wikidata record is not a person");

  // Labels for every linked item (places, awards, relatives, ...)
  const refIds = [...FIELDS.filter((f) => f.kind === "item").map((f) => f.prop), ...Object.keys(RELATIONS)].flatMap((p) => itemValues(e, p));
  const linked = refIds.length ? await getEntities(refIds, "labels") : {};

  const [wEn, wAm] = await Promise.all([
    e.sitelinks?.enwiki ? getWikipediaIntro(e.sitelinks.enwiki.title, "en").catch(() => null) : null,
    e.sitelinks?.amwiki ? getWikipediaIntro(e.sitelinks.amwiki.title, "am").catch(() => null) : null,
  ]);

  const nameEn = label(e, "en") ?? qid;
  const nameAm = e.labels?.am?.value ?? null;
  const wdUrl = `https://www.wikidata.org/wiki/${qid}`;
  const sources: SourceInput[] = [
    { key: "wd", url: wdUrl, title: `Wikidata: ${nameEn} (${qid})`, publisher: "Wikidata", source_type: "wikidata", credibility: "medium", excerpt: e.descriptions?.en?.value },
  ];
  const wikiSource = (w: WikiHit | null, key: string) => {
    if (!w) return;
    sources.push({ key, url: w.url, title: `Wikipedia (${w.language === "en" ? "English" : "Amharic"}): ${w.title}`, publisher: "Wikipedia", source_type: "wikipedia", language: w.language, credibility: "medium", excerpt: w.extract });
  };
  wikiSource(wEn, "wen");
  wikiSource(wAm, "wam");
  const wikiText = `${wEn?.extract ?? ""} ${wAm?.extract ?? ""}`.toLowerCase();

  let refN = 0;
  const refKeyFor = new Map<string, string>();
  const refKeys = (s: WdStatement) =>
    referenceUrls(s).map((u) => {
      if (!refKeyFor.has(u)) {
        const k = `ref${++refN}`;
        refKeyFor.set(u, k);
        let host = u; try { host = new URL(u).hostname.replace(/^www\./, ""); } catch {}
        sources.push({ key: k, url: u, title: `Reference cited in Wikidata (${host})`, publisher: host, source_type: "reference", credibility: rateUrl(u) });
      }
      return refKeyFor.get(u)!;
    });

  /** Status rules (see docs/RESEARCH-STANDARDS.md). */
  const statusFor = (s: WdStatement, value: string, refs: string[]): { status: ClaimStatus; keys: string[]; note?: string } => {
    const keys = ["wd", ...refs];
    const inWiki = value && wikiText.includes(value.toLowerCase());
    if (inWiki) keys.push(...(wEn && wEn.extract.toLowerCase().includes(value.toLowerCase()) ? ["wen"] : []), ...(wAm && wAm.extract.toLowerCase().includes(value.toLowerCase()) ? ["wam"] : []));
    if (refs.length) return { status: "verified", keys, note: "Wikidata statement backed by an external cited reference" };
    return { status: "reported", keys, note: inWiki ? "Stated in Wikidata and Wikipedia (not independent sources)" : "Stated in Wikidata only" };
  };

  const claims: ClaimInput[] = [];
  const occupations: string[] = [];
  for (const f of FIELDS) {
    const stmts = live(e, f.prop);
    const preferred = stmts.filter((s) => s.rank === "preferred");
    const use = f.single && preferred.length ? preferred : stmts;
    const values = use.map((s) => {
      const dv = s.mainsnak.datavalue;
      if (!dv) return null;
      if (f.kind === "time") return { s, value: formatTime(dv.value) ?? "", am: null };
      const id = (dv.value as { id: string }).id;
      return { s, value: label(linked[id], "en") ?? id, am: linked[id]?.labels?.am?.value ?? null };
    }).filter((v): v is { s: WdStatement; value: string; am: string | null } => !!v && !!v.value);

    const distinct = new Set(values.map((v) => v.value));
    const disputed = !!f.single && distinct.size > 1;
    for (const v of values) {
      const refs = refKeys(v.s);
      const st = statusFor(v.s, v.value, refs);
      claims.push({
        field: f.field, value: v.value, value_am: v.am,
        start_date: qualifierTime(v.s, "P580") ?? qualifierTime(v.s, "P585") ?? null,
        end_date: qualifierTime(v.s, "P582") ?? null,
        status: disputed ? "disputed" : st.status, sourceKeys: st.keys,
        note: disputed ? `Sources record ${distinct.size} different values` : st.note,
      });
      if (f.field === "occupation") occupations.push(v.value);
    }
    if (!values.length && EXPECTED.includes(f.field)) claims.push({ field: f.field, value: "Information unavailable", status: "unavailable", sourceKeys: [] });
  }

  const rels: RelationshipInput[] = [];
  for (const [prop, relation] of Object.entries(RELATIONS)) {
    for (const s of live(e, prop)) {
      const id = (s.mainsnak.datavalue?.value as { id?: string } | undefined)?.id;
      if (!id) continue;
      const refs = refKeys(s);
      rels.push({ relation, related_name: label(linked[id], "en") ?? id, related_wikidata_id: id, status: refs.length ? "verified" : "reported", sourceKeys: ["wd", ...refs] });
    }
  }

  const image = live(e, "P18")[0]?.mainsnak.datavalue?.value;
  const aliases = [...(e.aliases?.en ?? []), ...(e.aliases?.am ?? [])].map((a) => a.value).slice(0, 20);
  const person = await saveProfile(
    {
      name_en: nameEn, name_am: nameAm, aliases,
      description_en: e.descriptions?.en?.value ?? null, description_am: e.descriptions?.am?.value ?? null,
      category: categorise(occupations), wikidata_id: qid,
      image_url: typeof image === "string" ? commonsImageUrl(image) : null,
    },
    sources, claims, rels,
  );
  await writeBiographies(person.slug);
  return { person, claims: claims.length, sources: sources.length };
}
