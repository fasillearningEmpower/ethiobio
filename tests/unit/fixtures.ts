/** Minimal Wikimedia API fixtures, shaped like the real responses. */
const time = (t: string, precision = 11) => ({ type: "time", value: { time: t, precision } });
const item = (id: string) => ({ type: "wikibase-entityid", value: { id } });
const st = (dv: unknown, extra: Record<string, unknown> = {}) => ({ rank: "normal", mainsnak: { snaktype: "value", datavalue: dv }, ...extra });

export const runner = {
  id: "Q1001",
  labels: { en: { value: "Abebe Runner" }, am: { value: "አበበ ሯጭ" } },
  descriptions: { en: { value: "Ethiopian long-distance runner" } },
  aliases: { en: [{ value: "Abebe Ranner" }] },
  sitelinks: { enwiki: { title: "Abebe Runner" }, amwiki: { title: "አበበ ሯጭ" } },
  claims: {
    P31: [st(item("Q5"))],
    P27: [st(item("Q115"))],
    P106: [st(item("Q2000"), { references: [{ snaks: { P854: [{ datavalue: { type: "string", value: "https://www.worldathletics.org/athletes/abebe" } }] } }] })],
    P569: [st(time("+1973-04-18T00:00:00Z")), st(time("+1972-01-01T00:00:00Z", 9))],
    P19: [st(item("Q3000"))],
    P166: [st(item("Q4000"), { qualifiers: { P585: [{ datavalue: time("+1996-00-00T00:00:00Z", 9) }] } })],
    P26: [st(item("Q1002"))],
    P140: [st(item("Q9999"))], // religion: must be ignored
  },
};
export const labels: Record<string, unknown> = {
  Q2000: { id: "Q2000", labels: { en: { value: "long-distance runner" }, am: { value: "የረጅም ርቀት ሯጭ" } } },
  Q3000: { id: "Q3000", labels: { en: { value: "Asella" } } },
  Q4000: { id: "Q4000", labels: { en: { value: "Olympic gold medal" } } },
  Q1002: { id: "Q1002", labels: { en: { value: "Spouse Person" } } },
  Q115: { id: "Q115", labels: { en: { value: "Ethiopia" } } },
};
export const place = { id: "Q7000", labels: { en: { value: "Abebe Runner Stadium" } }, claims: { P31: [st(item("Q483110"))] } };
export const foreigner = { id: "Q8000", labels: { en: { value: "Abebe Runner" } }, descriptions: { en: { value: "Canadian hockey player" } }, claims: { P31: [st(item("Q5"))], P27: [st(item("Q16"))] } };

export function mockFetch(): typeof fetch {
  return (async (input: RequestInfo | URL) => {
    const url = new URL(String(input));
    const p = url.searchParams;
    const json = (b: unknown) => new Response(JSON.stringify(b), { status: 200, headers: { "content-type": "application/json" } });
    if (url.host === "www.wikidata.org" && p.get("action") === "wbsearchentities") return json({ search: [{ id: "Q1001", label: "Abebe Runner" }, { id: "Q7000", label: "Abebe Runner Stadium" }, { id: "Q8000", label: "Abebe Runner" }] });
    if (url.host === "www.wikidata.org" && p.get("action") === "wbgetentities") {
      const all: Record<string, unknown> = { Q1001: runner, Q7000: place, Q8000: foreigner, ...labels };
      return json({ entities: Object.fromEntries(p.get("ids")!.split("|").map((id) => [id, all[id] ?? { id, missing: "" }])) });
    }
    if (url.host.endsWith("wikipedia.org")) {
      const lang = url.host.split(".")[0];
      const extract = lang === "en" ? "Abebe Runner (born 18 April 1973) is an Ethiopian long-distance runner. He won the Olympic gold medal in 1996." : "አበበ ሯጭ ኢትዮጵያዊ የረጅም ርቀት ሯጭ ነው። በ1996 የኦሎምፒክ ወርቅ አሸንፏል።";
      return json({ query: { pages: { "1": { pageid: 1, index: 1, title: lang === "en" ? "Abebe Runner" : "አበበ ሯጭ", extract, fullurl: `https://${lang}.wikipedia.org/wiki/Abebe_Runner`, pageprops: { wikibase_item: "Q1001" } } } } });
    }
    return new Response("not found", { status: 404 });
  }) as typeof fetch;
}
