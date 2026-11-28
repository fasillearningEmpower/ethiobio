import { DatabaseSync } from "node:sqlite";
import fs from "node:fs";
import path from "node:path";
import { config } from "./config";

/**
 * Local SQLite store (Node's built-in driver, no native build step).
 * The same schema lives in supabase/schema.sql for the Postgres move.
 */
const SCHEMA = `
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
  created_at TEXT NOT NULL DEFAULT (datetime('now')),
  updated_at TEXT NOT NULL DEFAULT (datetime('now'))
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
  retrieved_at TEXT NOT NULL DEFAULT (datetime('now')),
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
  created_at TEXT NOT NULL DEFAULT (datetime('now'))
);
CREATE TABLE IF NOT EXISTS corrections (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  person_id INTEGER REFERENCES people(id) ON DELETE SET NULL,
  kind TEXT NOT NULL,               -- correction | removal | claim_profile
  message TEXT NOT NULL,
  evidence_url TEXT,
  contact TEXT,
  status TEXT NOT NULL DEFAULT 'open',
  created_at TEXT NOT NULL DEFAULT (datetime('now'))
);
CREATE TABLE IF NOT EXISTS http_cache (
  key TEXT PRIMARY KEY,
  body TEXT NOT NULL,
  fetched_at INTEGER NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_claims_person ON claims(person_id);
CREATE INDEX IF NOT EXISTS idx_sources_person ON sources(person_id);
`;

let db: DatabaseSync | null = null;

export function getDb(): DatabaseSync {
  if (db) return db;
  if (config.dbPath !== ":memory:") fs.mkdirSync(path.dirname(path.resolve(config.dbPath)), { recursive: true });
  db = new DatabaseSync(config.dbPath);
  db.exec("PRAGMA journal_mode = WAL; PRAGMA foreign_keys = ON;");
  db.exec(SCHEMA);
  return db;
}

/** For tests only. */
export function resetDbForTests() {
  db?.close();
  db = null;
}
