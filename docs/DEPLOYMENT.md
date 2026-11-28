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

## Option B: Vercel + Supabase (recommended)
The app switches to Postgres when `DATABASE_URL` (or `POSTGRES_URL`) is set, so nothing is stored on Vercel's temporary disk.
1. Supabase project: run `supabase/schema.sql` in the SQL editor (done for project `bjlgrfcpylxuvpfzuydv`).
2. In Vercel, **Add New → Project**, import `ethiobio` from GitHub. Framework: Next.js. **Root Directory: leave it as `./`** (the app is at the top of the repository; there is no `web` folder in it).
3. Connect the database, either way:
   - **Supabase integration (easiest):** in the Vercel project, Storage / Integrations → Supabase → connect the existing project. It sets `POSTGRES_URL` (transaction pooler), which EthioBio reads automatically. Extra options in that URL such as `sslmode` and `supa` are handled.
   - **By hand:** in Supabase, click **Connect**, copy the **Transaction pooler** URI (port 6543), replace `[YOUR-PASSWORD]`, and add it in Vercel as `DATABASE_URL`.
   Never commit it or paste it in chat.
4. Add the other variables from `.env.example`: `ETHIOBIO_CONTACT`, `ETHIOBIO_ADMIN_TOKEN` (long random string), `NEXT_PUBLIC_SITE_URL` (your Vercel or custom domain), and optionally `ANTHROPIC_API_KEY` and `BRAVE_SEARCH_API_KEY`.
5. Deploy. Redeploy after changing any variable.

The server connects as the database owner, so row-level security does not block it; RLS stops anyone using the public anon key from reading research files or corrections.

### Local development against Supabase
Put `DATABASE_URL=...` in `.env.local` (git-ignored) and run `npm run dev`. Remove the line to go back to the local SQLite file. Existing SQLite data is not copied across; profiles are rebuilt on demand from public sources.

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
