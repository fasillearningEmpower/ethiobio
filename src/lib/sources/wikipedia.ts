import { getJson } from "../http";

export type WikiLang = "en" | "am";
export interface WikiHit {
  title: string;
  extract: string;
  url: string;
  language: WikiLang;
  wikidataId?: string;
}

interface QueryResp {
  query?: {
    pages?: Record<
      string,
      { pageid: number; index?: number; title: string; extract?: string; fullurl?: string; pageprops?: { wikibase_item?: string } }
    >;
  };
  error?: { info: string };
}

const api = (lang: WikiLang, params: Record<string, string | number>) =>
  `https://${lang}.wikipedia.org/w/api.php?${new URLSearchParams({ format: "json", formatversion: "1", ...Object.fromEntries(Object.entries(params).map(([k, v]) => [k, String(v)])) })}`;

function toHits(data: QueryResp, lang: WikiLang): WikiHit[] {
  if (data.error) throw new Error(`Wikipedia: ${data.error.info}`);
  return Object.values(data.query?.pages ?? {})
    .sort((a, b) => (a.index ?? 99) - (b.index ?? 99))
    .map((p) => ({
      title: p.title,
      extract: p.extract || "",
      url: p.fullurl || `https://${lang}.wikipedia.org/?curid=${p.pageid}`,
      language: lang,
      wikidataId: p.pageprops?.wikibase_item,
    }));
}

/** Full-text search returning intro extracts and each page's Wikidata ID. */
export async function searchWikipedia(q: string, lang: WikiLang, limit = 6): Promise<WikiHit[]> {
  const data = await getJson<QueryResp>(
    api(lang, {
      action: "query", generator: "search", gsrsearch: q, gsrlimit: limit,
      prop: "extracts|info|pageprops", ppprop: "wikibase_item",
      exintro: 1, explaintext: 1, exchars: 600, inprop: "url",
    }),
  );
  return toHits(data, lang);
}

/** Intro extract for one known article title. */
export async function getWikipediaIntro(title: string, lang: WikiLang): Promise<WikiHit | null> {
  const data = await getJson<QueryResp>(
    api(lang, {
      action: "query", titles: title, redirects: 1,
      prop: "extracts|info|pageprops", ppprop: "wikibase_item",
      exintro: 1, explaintext: 1, exchars: 2500, inprop: "url",
    }),
    { ttlMs: 7 * 24 * 3600 * 1000 },
  );
  const hits = toHits(data, lang).filter((h) => h.extract);
  return hits[0] ?? null;
}
