import fs from "node:fs";
import path from "node:path";
import { config } from "./config";

/**
 * One async database interface with two drivers:
 *  - SQLite (Node's built-in node:sqlite) for local development and tests;
 *  - PostgreSQL (Supabase) when DATABASE_URL is set.
 * Repository code writes portable SQL with `?` placeholders; the pg driver
 * rewrites them to $1..$n. Rows come back in the same shape from both.
 */
export type Param = string | number | null;
export interface Db {
  dialect: "sqlite" | "pg";
  all<T = Record<string, unknown>>(sql: string, params?: Param[]): Promise<T[]>;
  get<T = Record<string, unknown>>(sql: string, params?: Param[]): Promise<T | undefined>;
  run(sql: string, params?: Param[]): Promise<void>;
  /** Run `fn` inside one transaction; rolls back if it throws. */
  tx<T>(fn: (db: Db) => Promise<T>): Promise<T>;
}

/** Placeholder for a JSON value (TEXT in SQLite, JSONB in Postgres). */
export const jsonParam = (db: Db) => (db.dialect === "pg" ? "CAST(? AS JSONB)" : "?");

export const SQLITE_SCHEMA = `
CREATE TABLE IF NOT EXISTS people (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  slug TEXT UNIQUE NOT NULL,
  name_en TEXT NOT NULL,
  name_am TEXT,
  aliases TEXT NOT NULL DEFAULT '[]',
  description_en TEXT,
  description_am TEXT,
  category TEXT,
  wikidata_id TEXT UNIQUE,
  image_url TEXT,
  kind TEXT NOT NULL DEFAULT 'public_figure',      -- public_figure | research_file
  review_status TEXT NOT NULL DEFAULT 'unreviewed', -- unreviewed | reviewed
  created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
);
CREATE TABLE IF NOT EXISTS sources (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  person_id INTEGER NOT NULL REFERENCES people(id) ON DELETE CASCADE,
  url TEXT NOT NULL,
  title TEXT NOT NULL,
  publisher TEXT,
  source_type TEXT NOT NULL,        -- wikipedia | wikidata | reference | web | manual
  language TEXT,
  credibility TEXT NOT NULL,        -- high | medium | low
  excerpt TEXT,
  retrieved_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
  UNIQUE(person_id, url)
);
CREATE TABLE IF NOT EXISTS claims (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  person_id INTEGER NOT NULL REFERENCES people(id) ON DELETE CASCADE,
  field TEXT NOT NULL,
  value TEXT NOT NULL,
  value_am TEXT,
  start_date TEXT,
  end_date TEXT,
  status TEXT NOT NULL,             -- verified | reported | unconfirmed | disputed | unavailable
  source_ids TEXT NOT NULL DEFAULT '[]',
  note TEXT
);
CREATE TABLE IF NOT EXISTS relationships (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  person_id INTEGER NOT NULL REFERENCES people(id) ON DELETE CASCADE,
  relation TEXT NOT NULL,
  related_name TEXT NOT NULL,
  related_wikidata_id TEXT,
  status TEXT NOT NULL,
  source_ids TEXT NOT NULL DEFAULT '[]'
);
CREATE TABLE IF NOT EXISTS biographies (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  person_id INTEGER NOT NULL REFERENCES people(id) ON DELETE CASCADE,
  language TEXT NOT NULL,
  content TEXT NOT NULL,
  method TEXT NOT NULL,             -- claude | template
  model TEXT,
  created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
);
CREATE TABLE IF NOT EXISTS corrections (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  person_id INTEGER REFERENCES people(id) ON DELETE SET NULL,
  kind TEXT NOT NULL,               -- correction | removal | claim_profile
  message TEXT NOT NULL,
  evidence_url TEXT,
  contact TEXT,
  status TEXT NOT NULL DEFAULT 'open',
  created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
);
CREATE TABLE IF NOT EXISTS http_cache (
  key TEXT PRIMARY KEY,
  body TEXT NOT NULL,
  fetched_at INTEGER NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_claims_person ON claims(person_id);
CREATE INDEX IF NOT EXISTS idx_sources_person ON sources(person_id);
`;

const JSON_COLS = new Set(["aliases", "source_ids"]);
const NUM_COLS = new Set(["id", "person_id", "fetched_at", "n"]);
const pad = (n: number) => String(n).padStart(2, "0");

/** Make Postgres rows look like SQLite rows (timestamps, JSON text, numbers). */
export function normalise<T>(row: Record<string, unknown>): T {
  const out: Record<string, unknown> = {};
  for (const [k, v] of Object.entries(row)) {
    if (v instanceof Date) {
      out[k] = `${v.getUTCFullYear()}-${pad(v.getUTCMonth() + 1)}-${pad(v.getUTCDate())} ${pad(v.getUTCHours())}:${pad(v.getUTCMinutes())}:${pad(v.getUTCSeconds())}`;
    } else if (JSON_COLS.has(k) && v !== null && typeof v !== "string") {
      out[k] = JSON.stringify(v);
    } else if (NUM_COLS.has(k) && (typeof v === "bigint" || (typeof v === "string" && /^-?\d+$/.test(v)))) {
      out[k] = Number(v);
    } else out[k] = v;
  }
  return out as T;
}

/** Rewrite `?` placeholders to $1..$n (our SQL never contains a literal `?`). */
export function toPg(sql: string): string {
  let i = 0;
  return sql.replace(/\?/g, () => `$${++i}`);
}

/* ---------------- SQLite ---------------- */
async function sqliteDb(file: string): Promise<Db> {
  const { DatabaseSync } = await import("node:sqlite");
  if (file !== ":memory:") fs.mkdirSync(path.dirname(path.resolve(file)), { recursive: true });
  const raw = new DatabaseSync(file);
  raw.exec("PRAGMA journal_mode = WAL; PRAGMA foreign_keys = ON;");
  raw.exec(SQLITE_SCHEMA);
  let queue: Promise<unknown> = Promise.resolve();
  let depth = 0;
  const db: Db = {
    dialect: "sqlite",
    async all<T>(sql: string, params: Param[] = []) { return raw.prepare(sql).all(...params) as unknown as T[]; },
    async get<T>(sql: string, params: Param[] = []) { return raw.prepare(sql).get(...params) as T | undefined; },
    async run(sql: string, params: Param[] = []) { raw.prepare(sql).run(...params); },
    tx<T>(fn: (d: Db) => Promise<T>): Promise<T> {
      if (depth > 0) return fn(db); // nested: join the open transaction
      // One connection, so transactions are serialised.
      const job = queue.then(async () => {
        depth++;
        raw.exec("BEGIN");
        try {
          const r = await fn(db);
          raw.exec("COMMIT");
          return r;
        } catch (e) {
          raw.exec("ROLLBACK");
          throw e;
        } finally {
          depth--;
        }
      });
      queue = job.catch(() => undefined);
      return job;
    },
  };
  return db;
}

/* ---------------- PostgreSQL ---------------- */
type Query = (text: string, params: Param[]) => Promise<Record<string, unknown>[]>;

function pgFrom(query: Query, begin: <T>(fn: (q: Query) => Promise<T>) => Promise<T>): Db {
  const db: Db = {
    dialect: "pg",
    async all<T>(sql: string, params: Param[] = []) { return (await query(toPg(sql), params)).map((r) => normalise<T>(r)); },
    async get<T>(sql: string, params: Param[] = []) { const r = await query(toPg(sql), params); return r[0] ? normalise<T>(r[0]) : undefined; },
    async run(sql: string, params: Param[] = []) { await query(toPg(sql), params); },
    tx: <T>(fn: (d: Db) => Promise<T>) => begin((q) => fn(pgFrom(q, (inner) => inner(q)))),
  };
  return db;
}

/** Supabase / any Postgres. prepare:false keeps it compatible with the transaction pooler (port 6543). */
async function postgresDb(url: string): Promise<Db> {
  const { default: postgres } = await import("postgres");
  const local = /@(localhost|127\.0\.0\.1)[:/]/.test(url);
  // Drop query options (e.g. Vercel's "?sslmode=require&supa=base-pooler.x"): postgres.js would
  // forward unknown ones to the server as settings, which fails. SSL is set explicitly below.
  url = url.split("?")[0];
  const sql = postgres(url, { prepare: false, max: 5, idle_timeout: 20, connect_timeout: 15, ssl: local ? false : "require" });
  const query: Query = async (text, params) => [...(await sql.unsafe(text, params as never[]))] as Record<string, unknown>[];
  return pgFrom(query, (fn) =>
    sql.begin(async (t) => fn(async (text, params) => [...(await t.unsafe(text, params as never[]))] as Record<string, unknown>[])) as never,
  );
}

/** In-process Postgres (PGlite) used by the test suite to check real Postgres behaviour. */
export function pgliteDb(client: {
  query: (text: string, params?: unknown[]) => Promise<{ rows: unknown[] }>;
  transaction: <T>(fn: (tx: { query: (text: string, params?: unknown[]) => Promise<{ rows: unknown[] }> }) => Promise<T>) => Promise<T>;
}): Db {
  const query: Query = async (text, params) => (await client.query(text, params)).rows as Record<string, unknown>[];
  return pgFrom(query, (fn) => client.transaction((t) => fn(async (text, params) => (await t.query(text, params)).rows as Record<string, unknown>[])));
}

let current: Promise<Db> | null = null;

export function getDb(): Promise<Db> {
  if (!current) {
    current = config.databaseUrl ? postgresDb(config.databaseUrl) : sqliteDb(config.dbPath);
    current.catch(() => { current = null; });
  }
  return current;
}

/** For tests only: swap the database (null resets to the configured one). */
export function setDbForTests(db: Db | null) {
  current = db ? Promise.resolve(db) : null;
}
