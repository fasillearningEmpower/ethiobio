# Architecture

## Decision
The 0.1/0.2 prototype (one HTML file and a Python proxy) was **replaced**, not extended. We kept its brand, its evidence-first policy and its research notebook idea. The production stack is Next.js 15 (App Router) + TypeScript + Tailwind CSS 4, with a server-side research pipeline and a database.

## Request flow
```
Browser ──> /search?q=…        (server component)
              └─ discover()     Discovery + Identity Resolution
                   ├─ Wikipedia EN search ┐
                   ├─ Wikipedia AM search ├─ in parallel, cached in the database, retries on HTTP 429
                   ├─ Wikidata search     │
                   └─ Brave web search    ┘ (only if a key is set)
                   └─ Wikidata entities → keep humans, check Ethiopian link, score names
         ──> POST /api/profiles {qid}
              └─ buildProfileFromWikidata()   Extraction + Verification
                   ├─ facts from Wikidata statements (+ qualifiers for dates)
                   ├─ external references (P854) become their own sources → "Verified"
                   ├─ Wikipedia EN/AM intros as sources
                   ├─ status rules (see RESEARCH-STANDARDS.md)
                   └─ saveProfile() in one transaction           Database
              └─ writeBiographies()                              Biography + Translation
                   ├─ Claude (structured output, citations validated) if ANTHROPIC_API_KEY
                   └─ otherwise a fact-only template
         ──> /people/[slug]   profile, facts table, timeline, relationships, sources, corrections form
```

## The "agents" as modules
The brief lists ten agents. In the MVP they are plain modules in one service. That's cheaper, easier to test, and easy to split later.

| Agent | Module | Status |
|---|---|---|
| Orchestrator | `src/app/api/profiles`, `src/app/search` | ✅ |
| Discovery | `src/lib/research/discover.ts`, `src/lib/sources/*` | ✅ Wikipedia, Wikidata; web search needs key |
| Identity resolution | `discover.ts` + `src/lib/names.ts` | ✅ name folding, titles, Amharic, human + Ethiopian checks, ambiguity warning |
| Extraction | `src/lib/research/profile.ts` | ✅ structured (Wikidata). Free-text extraction from web pages is Phase 2 |
| Verification | `profile.ts` status rules + `credibility.ts` | ✅ |
| Biography | `src/lib/research/biography.ts` | ✅ |
| Translation | Claude writes the Amharic version; Amharic Wikipedia is used when present | ✅ with key |
| Knowledge graph | `src/lib/graph.ts`, `src/components/graph.tsx`, `/connections`, `/api/graph` | ✅ Documented relationships only; links recorded on both profiles merge into one; research files excluded. Server-rendered SVG (no client library, fast on phones) |
| Database | `src/lib/db.ts`, `src/lib/repo.ts`, `supabase/schema.sql` | ✅ One async interface, two drivers: SQLite (local) and Postgres/Supabase (`DATABASE_URL`, `postgres` driver, pooler-safe). Same suite runs on both |
| Quality assurance | citation validation in `biography.ts`, tests | 🟡 automated checks; editor review in `/admin` |

## Data model
`people` · `sources` · `claims` (one fact, its status and source IDs) · `relationships` · `biographies` (JSON paragraphs with cited source IDs) · `corrections` · `http_cache`. See `supabase/schema.sql`.

## Security
Keys are read only on the server (`src/lib/config.ts`). Forms validate input lengths and URL schemes. Research files and the admin pages are `noindex` and excluded in `robots.txt`. The admin token is a stopgap until Supabase Auth arrives (Phase 3). Security headers are set in `next.config.ts`.
