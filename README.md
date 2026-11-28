# EthioBio

**Discover the People. Understand Their Stories.**

EthioBio is a source-cited knowledge platform about Ethiopian people, in Ethiopia and in the diaspora, in English and Amharic. You search for a name. EthioBio finds the matching documented people, separates people who share a name, and builds a profile in which every fact links to its source and carries a verification label. The biography is written only from those cited facts.

> Status: **MVP 0.3** (working application, local database). See [docs/ROADMAP.md](docs/ROADMAP.md).

## Quick start

Requirements: Node.js 22.13 or later.

```bash
npm install
cp .env.example .env.local      # then fill in what you have (all keys optional)
npm run dev                     # http://localhost:3000
```

With no `DATABASE_URL`, a local SQLite database is created automatically at `./data/ethiobio.db`. Set `DATABASE_URL` to your Supabase connection string (Transaction pooler, port 6543) and the same app uses Postgres instead; run `supabase/schema.sql` in Supabase first.

## What works today

| Capability | Status |
|---|---|
| Live people search across English Wikipedia, Amharic Wikipedia and Wikidata | ✅ Live |
| Amharic-script search and spelling-tolerant matching (Gebre/Gabre/Ghebre, titles such as Dr, Ato, Pastor, ዶ/ር set aside) | ✅ Live |
| Identity resolution: only humans are kept, Ethiopian connection is checked, and look-alike names are never merged | ✅ Live |
| Cited profiles: facts, sources, credibility ratings, timeline, documented relationships | ✅ Live |
| Verification labels: Verified / Reported / Unconfirmed / Disputed / Unavailable | ✅ Live |
| Biography in English + Amharic: written by Claude from cited claims (with a key), or assembled by a fact-only template (without one) | ✅ Live (Claude part needs `ANTHROPIC_API_KEY`) |
| Persistent storage (profiles, sources, claims, biographies, corrections, API response cache) | ✅ SQLite locally, Supabase/Postgres via `DATABASE_URL` (both tested) |
| Private research files for people who are not documented public figures | ✅ Live |
| Correction, removal and profile-claim requests; editorial dashboard (`/admin`) | ✅ Live (token-protected) |
| SEO: per-profile metadata, JSON-LD `Person`, sitemap, robots | ✅ Live |
| Connections map: documented family relationships as a graph on each profile and on `/connections` | ✅ Live |
| Public JSON API (`/api/search`, `/api/people/[slug]`, `/api/graph`) | ✅ Live |
| Web search (news, institutional pages) | ⏳ Needs `BRAVE_SEARCH_API_KEY` |
| Facebook, Instagram, TikTok, LinkedIn, X, YouTube | 🔗 External search links only. No general people-search API exists |

## Documentation

- [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md): how the system works, and the agent modules
- [docs/RESEARCH-STANDARDS.md](docs/RESEARCH-STANDARDS.md): verification rules, privacy rules, naming
- [docs/TESTING.md](docs/TESTING.md): unit, live and browser tests, and the latest results
- [docs/DEPLOYMENT.md](docs/DEPLOYMENT.md): how to deploy, and the credentials you'll need
- [docs/ROADMAP.md](docs/ROADMAP.md): roadmap and progress tracker
- [CHANGELOG.md](CHANGELOG.md)
