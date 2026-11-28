# Changelog

## 0.4.0 (2026-11-28): Connections map
- Knowledge graph from documented relationships only (Wikidata spouse, parent, child, sibling, each sourced).
- Each profile shows a relationship graph; people with an EthioBio profile are linked, others link to a search for their public record.
- New `/connections` page with every connected group, and `/api/graph` (JSON, optional `?id=Q…`).
- The same link recorded on two profiles is shown once, with the stronger status. Research files never appear.
- Tests: 5 graph unit tests; 7 new browser checks (39 total).

## 0.3.1 (2026-11-28): Supabase connection
- Postgres/Supabase driver: set `DATABASE_URL` and the app stores everything in Supabase; without it, local SQLite as before.
- One async database interface for both drivers; portable SQL (`ON CONFLICT`, `RETURNING`).
- Reads `POSTGRES_URL` (set by Vercel's Supabase integration) when `DATABASE_URL` is absent; extra URL options are stripped.
- The pipeline test suite now also runs on a real Postgres engine (PGlite) with `supabase/schema.sql`.

## 0.3.0 (2026-11-28): Functional MVP
- New production application (Next.js 15, TypeScript, Tailwind 4) replacing the 0.2 prototype.
- Live search across English Wikipedia, Amharic Wikipedia and Wikidata, with a response cache and rate-limit backoff.
- Identity resolution: humans only, Ethiopian-connection check, spelling-tolerant and Amharic name matching, titles set aside, ambiguity warnings.
- Cited profiles: facts with Verified / Reported / Unconfirmed / Disputed / Unavailable labels, source credibility, timeline, documented relationships, image.
- Biographies in English and Amharic: Claude (structured output, citations validated) when `ANTHROPIC_API_KEY` is set; a fact-only template otherwise.
- SQLite persistence; Supabase/Postgres schema with row-level security.
- Private research files for people who are not documented public figures.
- Correction, removal and profile-claim requests; token-protected editorial dashboard.
- SEO: metadata, JSON-LD Person, sitemap, robots. Public JSON API.
- Tests: unit (Vitest), live end-to-end against Wikimedia, browser (Playwright).

## 0.2 (2026-11-28)
Prototype fixes: auto-saved notes, Ethiopia-focused search, clearer errors, phone layout.

## 0.1
Original prototype upload.
