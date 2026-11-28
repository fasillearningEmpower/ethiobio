# Testing

| Suite | Command | What it covers |
|---|---|---|
| Unit | `npm test` | Runs the research pipeline twice: on SQLite and on a real Postgres engine (PGlite) loaded with `supabase/schema.sql`. Also: name folding and titles (English and Amharic), dates, credibility, discovery filtering, verification rules, disputes, privacy exclusions, biography citations, research files, categories. Uses Wikimedia-shaped fixtures, so it never touches the network. |
| Live end-to-end | `npm run test:live -- http://localhost:3000 > report.json` | Real Wikipedia + Wikidata calls for 14 notable Ethiopians across categories: search, identity, profile build and checks |
| Browser | `npm run test:e2e -- http://localhost:3000 ./shots <admin-token>` | Playwright, desktop + phone: home, search, profile, citations, Amharic, corrections, research files, admin, robots, sitemap, JSON-LD, no horizontal scroll, no JS errors |

## Latest results (2026-11-28, v0.4.0)
- **Unit:** 26/26 passed (pipeline on SQLite and on Postgres, Postgres row shapes, knowledge graph).
- **Browser:** 39/39 checks passed (now including the Connections page and graph API) (desktop 1280px and phone 390px).
- **Lint and type check:** clean. Production build succeeds.
- **Live, 14 cases:** all 14 resolved to the correct person, with category, cited claims and a biography. Every paragraph and every non-unavailable claim had at least one valid source.

| Query | Resolved to | Category | Verified / Reported / Disputed | Sources (high cred.) |
|---|---|---|---|---|
| Haile Gebrselassie | Q171500 | Sports | 7 / 6 / 0 | 13 (1+) |
| Tirunesh Dibaba | Q6003 | Sports | 1 / 5 / 0 | 3 |
| Aster Aweke | Q469834 | Music | 0 / 7 / 0 | 3 |
| Mulatu Astatke | Q382901 | Music | 2 / 12 / 0 | 5 |
| Aklilu Lemma | Q2829099 | Science & Academia | 1 / 12 / 0 | 3 |
| Gebisa Ejeta | Q153540 | Science & Academia | 5 / 9 / 0 | 7 (3) |
| Tsegaye Gabre-Medhin | Q335732 | Literature & Media | 1 / 9 / 0 | 4 |
| Sahle-Work Zewde | Q7399685 | Government & Public Service | 8 / 4 / 0 | 7 (2) |
| Bethlehem Tilahun Alemu | Q15845117 | Business | 1 / 8 / 0 | 3 |
| Afewerk Tekle | Q382165 | Arts & Film | 2 / 7 / 0 | 5 |
| Haile Gerima | Q2274006 | Arts & Film | 0 / 14 / 0 | 2 |
| ኃይሌ ገብረሥላሴ (Amharic script) | Q171500 | Sports | same profile, no duplicate | |
| Haile Gebreselassie (variant spelling) | Q171500 | Sports | same profile, no duplicate | |
| Tilahun Gesese (misspelling) | Q335753 Tilahun Gessesse | Music | 1 / 6 / **2** (two recorded birth dates) | 4 |

Bugs that the tests found and that were fixed: spelling variants with an inserted vowel did not match (fixed with consonant-skeleton matching); misspelled names returned nothing (fixed with a fuzzy second search); categories were picked from any occupation rather than the primary one (fixed); Wikimedia rate limits (fixed with backoff, more retries and the cache).

## Research test case: "Pastor Dawit" and "Pastor Sofi"
Handled as possibly private individuals, assuming neither their identity nor any relationship between them.
- **Pastor Sofi:** no documented Ethiopian public figure in Wikipedia or Wikidata. EthioBio says so plainly, sets the title aside, offers source links and a private research file.
- **Pastor Dawit:** a single given name. EthioBio warns that it isn't enough to identify anyone, asks for the father's name, flags several documented "Dawit"s (for example historical emperors) as different people, and merges nothing.
- **Public web check (manual, outside the app):** the only public trace found was a pair of TikTok accounts (low-credibility social media). That is a lead, not evidence, so nothing was published or stored as a fact.
- **Conclusion:** the platform behaved as designed. To go further it needs (a) the full names, and (b) either public professional sources (church or ministry websites, conference pages) or the people's own consent to a professional biography.

## Known limitations
- Shared cloud servers are rate-limited by Wikimedia. Set `ETHIOBIO_CONTACT`; the cache absorbs repeat lookups.
- Photos come from Wikimedia Commons, and the sandbox couldn't load them (blocked host). Initials are shown as a fallback.
- AI biographies and web search weren't exercised live, because no keys are configured yet. The fact-only template was used instead.
