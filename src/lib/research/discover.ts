import { searchWikipedia, type WikiHit } from "../sources/wikipedia";
import { searchWikidata, getEntities, itemValues, label, type WdEntity } from "../sources/wikidata";
import { webSearch, discoveryLinks, type WebHit } from "../sources/websearch";
import { bestNameSimilarity, isEthiopic, stripTitles } from "../names";
import { findLocalPeople, type PersonRow } from "../repo";
import { rateUrl } from "./credibility";

/** Wikidata items for Ethiopia and its historical states (citizenship check). */
export const ETHIOPIA_QIDS = new Set(["Q115", "Q207521"]);
const ETHIOPIAN_TEXT = /ethiopi|ኢትዮጵያ|abyssinia/i;
/** A title tells us something about the role; use it to rank, never to filter. */
const TITLE_HINTS: [RegExp, RegExp][] = [
  [/pastor|ፓስተር|ፓ\/ር|evangelist|rev|qes|kes|ቄስ|bishop|abune|abba|aba|አባ|deacon|ዲያቆን|memhir|መምህር/i, /pastor|priest|bishop|clergy|evangel|preacher|minister of religion|theolog|church|gospel|religious|patriarch|monk/i],
  [/^(dr|prof|professor|ዶ\/ር|ዶክተር|ፕሮፌሰር|ፕ\/ር)\.?$/i, /physician|scientist|professor|researcher|academic|scholar|doctor|surgeon|economist/i],
  [/eng|ኢንጂነር|ኢ\/ር/i, /engineer/i],
  [/ambassador|h\.?e\.?/i, /ambassador|diplomat|politician|minister/i],
];

export interface Candidate {
  wikidataId: string;
  nameEn: string;
  nameAm?: string;
  description?: string;
  score: number;
  reasons: string[];
  ethiopian: boolean;
  wikipedia: { en?: string; am?: string };
  snippet?: string;
  existingSlug?: string;
}

export interface DiscoveryResult {
  query: string;
  name: string;
  titles: string[];
  candidates: Candidate[];
  ambiguous: boolean;
  local: PersonRow[];
  webLeads: (WebHit & { credibility: string })[];
  links: { name: string; url: string }[];
  errors: string[];
  notes: string[];
}

async function safe<T>(label: string, p: Promise<T>, errors: string[], fallback: T): Promise<T> {
  try { return await p; } catch { errors.push(label); return fallback; }
}

export async function discover(query: string): Promise<DiscoveryResult> {
  const { name, titles } = stripTitles(query.trim().slice(0, 200));
  const errors: string[] = [];
  const notes: string[] = [];
  const amharic = isEthiopic(name);

  const [enWiki, amWiki, wdEn, wdAm, web] = await Promise.all([
    safe("Wikipedia (English)", amharic ? Promise.resolve([] as WikiHit[]) : searchWikipedia(name, "en"), errors, [] as WikiHit[]),
    safe("Wikipedia (Amharic)", searchWikipedia(name, "am"), errors, [] as WikiHit[]),
    safe("Wikidata", searchWikidata(name, "en"), errors, []),
    safe("Wikidata (Amharic)", amharic ? searchWikidata(name, "am") : Promise.resolve([]), errors, []),
    safe("Web search", webSearch(`${name} Ethiopia`), errors, [] as WebHit[]),
  ]);

  // Fuzzy second pass for spelling variants the search engines miss (e.g. "Gesese" vs "Gessesse").
  if (!amharic && ![...enWiki, ...amWiki].some((h) => h.wikidataId) && wdEn.length === 0) {
    const fuzzy = name.split(/\s+/).map((w) => (w.length > 3 ? `${w}~` : w)).join(" ");
    enWiki.push(...(await safe("Wikipedia (English)", searchWikipedia(fuzzy, "en"), errors, [] as WikiHit[])));
    if (enWiki.length) notes.push("No exact match, so similar spellings were searched.");
  }
  const idSet = new Set<string>([...enWiki, ...amWiki].map((h) => h.wikidataId).filter(Boolean) as string[]);
  for (const h of [...wdEn, ...wdAm]) idSet.add(h.id);

  let entities: Record<string, WdEntity> = {};
  if (idSet.size) entities = await safe("Wikidata", getEntities([...idSet], "labels|descriptions|aliases|claims|sitelinks"), errors, {});

  const local = await findLocalPeople(name);
  const localByQid = new Map(local.filter((p) => p.wikidata_id).map((p) => [p.wikidata_id!, p.slug]));
  const extractByQid = new Map<string, string>();
  for (const h of [...enWiki, ...amWiki]) if (h.wikidataId && h.extract && !extractByQid.has(h.wikidataId)) extractByQid.set(h.wikidataId, h.extract);

  let nonPeople = 0;
  const candidates: Candidate[] = [];
  for (const id of idSet) {
    const e = entities[id];
    if (!e || e.missing !== undefined) continue;
    if (!itemValues(e, "P31").includes("Q5")) { nonPeople++; continue; }
    const names = [
      label(e, "en"), e.labels?.am?.value,
      ...(e.aliases?.en ?? []).map((a) => a.value), ...(e.aliases?.am ?? []).map((a) => a.value),
    ];
    const sim = bestNameSimilarity(name, names);
    if (sim < 0.5) continue;
    const citizen = itemValues(e, "P27").some((c) => ETHIOPIA_QIDS.has(c));
    const descEn = e.descriptions?.en?.value;
    const textual = ETHIOPIAN_TEXT.test(`${descEn ?? ""} ${e.descriptions?.am?.value ?? ""}`) || !!e.sitelinks?.amwiki;
    const ethiopian = citizen || textual;
    const reasons = [`Name match ${Math.round(sim * 100)}%`];
    if (citizen) reasons.push("Ethiopian citizenship recorded in Wikidata");
    else if (textual) reasons.push("Described as Ethiopian or has an Amharic Wikipedia article");
    else reasons.push("No Ethiopian connection found");
    if (e.sitelinks?.enwiki) reasons.push("English Wikipedia article");
    if (e.sitelinks?.amwiki) reasons.push("Amharic Wikipedia article");
    const roleText = `${descEn ?? ""} ${e.descriptions?.am?.value ?? ""}`;
    const roleMatch = titles.some((t) => TITLE_HINTS.some(([tr, dr]) => tr.test(t) && dr.test(roleText)));
    if (roleMatch) reasons.push(`Role fits the title "${titles.join(" ")}"`);
    const score = Math.min(1, 0.6 * sim + (citizen ? 0.3 : textual ? 0.2 : 0) + (e.sitelinks?.enwiki || e.sitelinks?.amwiki ? 0.1 : 0) + (roleMatch ? 0.1 : 0)) - (titles.length && !roleMatch ? 0.05 : 0);
    candidates.push({
      wikidataId: id,
      nameEn: label(e, "en") ?? id,
      nameAm: e.labels?.am?.value,
      description: descEn ?? e.descriptions?.am?.value,
      score: Math.round(score * 100) / 100,
      reasons,
      ethiopian,
      wikipedia: {
        en: e.sitelinks?.enwiki ? `https://en.wikipedia.org/wiki/${encodeURIComponent(e.sitelinks.enwiki.title.replace(/ /g, "_"))}` : undefined,
        am: e.sitelinks?.amwiki ? `https://am.wikipedia.org/wiki/${encodeURIComponent(e.sitelinks.amwiki.title.replace(/ /g, "_"))}` : undefined,
      },
      snippet: extractByQid.get(id),
      existingSlug: localByQid.get(id),
    });
  }
  candidates.sort((a, b) => Number(b.ethiopian) - Number(a.ethiopian) || b.score - a.score);
  if (name.split(/\s+/).filter(Boolean).length === 1)
    notes.push("A single name is not enough to identify someone. Ethiopian names are usually given name + father's name, so add the father's name (and grandfather's if known) for a reliable match.");

  const strong = candidates.filter((c) => c.ethiopian && c.score >= 0.7);
  const ambiguous = strong.length > 1;
  if (ambiguous) notes.push(`${strong.length} documented people match this name. Check the descriptions and pick the right person; do not merge them.`);
  if (!candidates.some((c) => c.ethiopian))
    notes.push("No documented Ethiopian public figure with this name was found in Wikipedia or Wikidata. The person may not be a public figure. Use the source links to look for public professional information, and start a research file only with public sources.");
  if (titles.length) notes.push(`Title "${titles.join(" ")}" was set aside for matching; titles are often missing from records.`);
  if (nonPeople) notes.push(`${nonPeople} non-person results (places, organisations, works) were filtered out.`);

  return {
    query, name, titles, candidates, ambiguous, local, errors: [...new Set(errors)], notes,
    webLeads: web.map((w) => ({ ...w, credibility: rateUrl(w.url) })),
    links: discoveryLinks(name),
  };
}
