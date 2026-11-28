/** Central runtime configuration. Every secret stays server-side. */
export const config = {
  version: "0.3.1",
  dbPath: process.env.ETHIOBIO_DB_PATH || "./data/ethiobio.db",
  // Supabase/Postgres connection string. When set it replaces the local SQLite file.
  // POSTGRES_URL is what Vercel's Supabase integration sets (transaction pooler).
  databaseUrl: process.env.DATABASE_URL || process.env.POSTGRES_URL || "",
  // Wikimedia asks API clients to identify themselves with a contact (URL or email).
  userAgent: `EthioBio/0.3 (${process.env.ETHIOBIO_CONTACT || "development build"})`,
  anthropicKey: process.env.ANTHROPIC_API_KEY || "",
  anthropicModel: process.env.ETHIOBIO_MODEL || "claude-opus-5-5",
  braveKey: process.env.BRAVE_SEARCH_API_KEY || "",
  adminToken: process.env.ETHIOBIO_ADMIN_TOKEN || "",
  siteUrl: process.env.NEXT_PUBLIC_SITE_URL || "http://localhost:3000",
};

/** Which connectors are live right now. Shown honestly in the UI. */
export function connectorStatus() {
  return [
    { name: "Wikipedia (English)", status: "live", note: "Public API, no key needed" },
    { name: "Wikipedia (Amharic)", status: "live", note: "Public API, no key needed" },
    { name: "Wikidata", status: "live", note: "Structured facts, aliases, documented relationships" },
    { name: "Web search (Brave)", status: config.braveKey ? "live" : "needs key", note: "Finds news, institutional and other public pages" },
    { name: "Claude biography writer", status: config.anthropicKey ? "live" : "needs key", note: "Writes cited EN/AM biographies from verified claims only" },
    { name: "Google, YouTube, Facebook, Instagram, TikTok, LinkedIn, X", status: "links only", note: "External search links; no general people-search API is offered" },
  ] as const;
}
