# EthioBio roadmap and progress tracker

Last updated: 2026-11-28 · Current version: **0.4.0** (working MVP; SQLite locally, Supabase in production)

Key: ✅ done and tested · 🟡 partly done · ⬜ planned · ⛔ blocked on owner (credential, payment or decision)

## Phase 0: Prototype (0.1–0.2) ✅
Review of the original prototype, bug fixes, tests and documentation.

## Phase 1: Functional MVP (0.3), in progress
| Item | Status | Notes |
|---|---|---|
| Next.js + TypeScript + Tailwind app, EthioBio design system | ✅ | Green, gold and ivory; mobile tested at 390px |
| Live people search: Wikipedia EN/AM + Wikidata | ✅ | Parallel, cached, retries on rate limits |
| Amharic-script search and spelling-tolerant name matching | ✅ | Unit-tested |
| Identity resolution (humans only, Ethiopian link, ambiguity warning) | ✅ | |
| Cited profiles with 5 verification labels and source credibility | ✅ | |
| Biography EN + AM (template now; Claude when a key is added) | ✅ / ⛔ | Needs `ANTHROPIC_API_KEY` |
| Persistent database: SQLite locally, Supabase/Postgres in production | ✅ | Schema loaded in Supabase |
| Research files for people who are not public figures | ✅ | Private, noindex |
| Corrections, removals, profile claims, editorial dashboard | ✅ | Token login (temporary) |
| SEO (metadata, JSON-LD, sitemap, robots) | ✅ | |
| Public JSON API | ✅ | |
| Connections map (knowledge graph): per-profile graph + `/connections` + `/api/graph` | ✅ | 0.4.0. SVG rather than React Flow: no extra JavaScript, works on phones |
| GitHub repository | ⛔ | Owner creates an empty repo and connects it |
| Postgres adapter (switch from SQLite to Supabase via `DATABASE_URL`) | ✅ | Tested on PGlite with the production schema; owner adds the connection string |
| Deploy (Vercel + Supabase, or a host with a disk) | ⛔ | Needs hosting account and domain |
| Wikimedia contact (`ETHIOBIO_CONTACT`) | ⛔ | Owner decides the public contact URL or email |

## Phase 2: Deeper research
| Item | Status |
|---|---|
| Web search connector (Brave) → news, government, university and institutional pages | 🟡 code ready, ⛔ key |
| Claude extraction of facts from web pages (claims + quotes), labelled Unconfirmed until a second source agrees | ⬜ |
| YouTube Data API (interviews, talks) | ⬜ needs Google API key |
| Ethiopian news outlets and archives (site-restricted search) | ⬜ |
| Natural-language questions ("Which Ethiopian women won Olympic gold?") over the database + pgvector | ⬜ |
| Duplicate detection across profiles | 🟡 (by Wikidata ID); fuzzy across research files ⬜ |
| Facebook, Instagram, TikTok, LinkedIn, X | 🔗 links only. No general people-search APIs; partner programmes would be needed |

## Phase 3: Community and editorial
Editor accounts (Supabase Auth) and roles · per-claim review in the dashboard · profile claiming with verification · community contributions with moderation · audit log.

## Phase 4: Commercial
Premium professional profiles (consent-based) · clearly labelled sponsored profiles · biography writing service · institutional subscriptions and API licensing · diaspora business directory. The rule throughout: payment never changes a verification label.

## Risks and decisions
- **Wikimedia rate limits.** Shared cloud servers get throttled; a proper contact User-Agent and the built-in cache reduce this.
- **Data protection.** Confirm the obligations under Ethiopia's personal data protection law (believed to be Proclamation No. 1321/2024) before publishing profiles of living people who aren't public figures.
- **Business validation.** Test one paid offer, such as verified professional profiles, with real buyers alongside Phase 1.
