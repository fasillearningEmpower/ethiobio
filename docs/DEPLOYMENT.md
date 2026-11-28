# Deployment

## Option A: today (works with the current SQLite database)
Use any Node host with a **persistent disk**, such as Render, Railway, Fly.io or a small VPS.

```bash
npm ci
npm run build
ETHIOBIO_DB_PATH=/data/ethiobio.db \
ETHIOBIO_CONTACT="https://your-domain.example (contact@your-domain.example)" \
ETHIOBIO_ADMIN_TOKEN=<long random string> \
NEXT_PUBLIC_SITE_URL=https://your-domain.example \
ANTHROPIC_API_KEY=<optional> BRAVE_SEARCH_API_KEY=<optional> \
npm start
```
- Node.js 22.13 or later (the database uses the built-in `node:sqlite`).
- Mount `/data` on a persistent volume and back it up daily.
- `ETHIOBIO_CONTACT` is required by Wikimedia's API policy. Without it, requests get rate-limited.

## Option B: Vercel + Supabase (target)
Vercel's file system is temporary, so the SQLite file would be lost between requests. Deploy to Vercel **after** the Postgres adapter lands (roadmap Phase 1, next item):
1. Create a Supabase project. In the SQL editor, run `supabase/schema.sql`.
2. In Vercel, import the GitHub repo and set the environment variables from `.env.example`, plus `DATABASE_URL` from Supabase.
3. Set the production domain in `NEXT_PUBLIC_SITE_URL`.

## Credentials checklist (owner action)
| Credential | Needed for | Cost |
|---|---|---|
| GitHub repository | Source control, Vercel deploys | Free |
| Supabase project (`DATABASE_URL`) | Production database | Free tier to start |
| Vercel account | Hosting | Free tier to start |
| `ANTHROPIC_API_KEY` | AI-written EN/AM biographies | Pay per use. A profile is a few thousand tokens |
| `BRAVE_SEARCH_API_KEY` | Web, news and institutional sources | Free tier, then paid |
| Domain name | Public launch | ~$10–15/year |
| `ETHIOBIO_CONTACT` | Wikimedia policy | Free |
