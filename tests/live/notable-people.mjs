// Live end-to-end test against a running EthioBio server (default http://127.0.0.1:3000).
// For each query: search -> pick top Ethiopian candidate -> build profile -> check it.
// Usage: node tests/live/notable-people.mjs [baseUrl] > report.json
const base = process.argv[2] || "http://127.0.0.1:3000";
const CASES = [
  ["Haile Gebrselassie", "Sports"], ["Tirunesh Dibaba", "Sports"],
  ["Aster Aweke", "Music"], ["Mulatu Astatke", "Music"],
  ["Aklilu Lemma", "Science & Academia"], ["Gebisa Ejeta", "Science & Academia"],
  ["Tsegaye Gabre-Medhin", "Literature & Media"], ["Sahle-Work Zewde", "Government & Public Service"],
  ["Bethlehem Tilahun Alemu", "Business"], ["Afewerk Tekle", "Arts & Film"], ["Haile Gerima", "Arts & Film"],
  ["ኃይሌ ገብረሥላሴ", "Sports"], ["Haile Gebreselassie", "Sports"], ["Tilahun Gesese", "Music"],
];
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const only = process.env.ONLY ? process.env.ONLY.split("|") : null;
const results = [];
for (const [q, expected] of CASES.filter(([q]) => !only || only.includes(q))) {
  const t0 = Date.now();
  const row = { query: q, expectedCategory: expected };
  try {
    const s = await (await fetch(`${base}/api/search?q=${encodeURIComponent(q)}`)).json();
    row.searchErrors = s.errors; row.candidates = s.candidates.length; row.ambiguous = s.ambiguous;
    const top = s.candidates.find((c) => c.ethiopian);
    row.top = top ? `${top.nameEn} (${top.wikidataId}) ${Math.round(top.score * 100)}%` : null;
    if (top) {
      const b = await fetch(`${base}/api/profiles`, { method: "POST", headers: { Accept: "application/json", "Content-Type": "application/json" }, body: JSON.stringify({ qid: top.wikidataId }) });
      const built = await b.json();
      if (built.slug) {
        const p = await (await fetch(`${base}/api/people/${built.slug}`)).json();
        const by = (st) => p.claims.filter((c) => c.status === st).length;
        const en = p.biographies.find((x) => x.language === "en")?.content ?? [];
        const am = p.biographies.find((x) => x.language === "am")?.content ?? [];
        const sourceIds = new Set(p.sources.map((x) => x.id));
        Object.assign(row, {
          slug: built.slug, nameAm: p.person.name_am, category: p.person.category, categoryOk: p.person.category === expected,
          sources: p.sources.length, highCredSources: p.sources.filter((x) => x.credibility === "high").length,
          claims: { verified: by("verified"), reported: by("reported"), disputed: by("disputed"), unavailable: by("unavailable") },
          relationships: p.relationships.length,
          bioEnParagraphs: en.length, bioAmParagraphs: am.length,
          everyParagraphCited: [...en, ...am].every((x) => x.cites.length && x.cites.every((c) => sourceIds.has(c))),
          everyClaimSourced: p.claims.filter((c) => c.status !== "unavailable").every((c) => c.source_ids.length > 0),
          bioStart: en[0]?.text.slice(0, 160),
        });
      } else row.buildError = built.error;
    }
  } catch (e) { row.error = String(e); }
  row.seconds = Math.round((Date.now() - t0) / 100) / 10;
  results.push(row);
  console.error(`${q}: ${row.top ?? "no match"} ${row.category ?? ""} ${row.seconds}s`);
  await sleep(1500);
}
console.log(JSON.stringify(results, null, 2));
