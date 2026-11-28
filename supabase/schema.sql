-- EthioBio schema for Supabase / PostgreSQL (mirrors src/lib/db.ts).
-- Run in the Supabase SQL editor. pgvector powers semantic search in Phase 2.
CREATE EXTENSION IF NOT EXISTS vector;
CREATE TABLE IF NOT EXISTS people (
  id BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  slug TEXT UNIQUE NOT NULL,
  name_en TEXT NOT NULL,
  name_am TEXT,
  aliases JSONB NOT NULL DEFAULT '[]',
  description_en TEXT,
  description_am TEXT,
  category TEXT,
  wikidata_id TEXT UNIQUE,
  image_url TEXT,
  kind TEXT NOT NULL DEFAULT 'public_figure',      -- public_figure | research_file
  review_status TEXT NOT NULL DEFAULT 'unreviewed', -- unreviewed | reviewed
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE TABLE IF NOT EXISTS sources (
  id BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  person_id BIGINT NOT NULL REFERENCES people(id) ON DELETE CASCADE,
  url TEXT NOT NULL,
  title TEXT NOT NULL,
  publisher TEXT,
  source_type TEXT NOT NULL,        -- wikipedia | wikidata | reference | web | manual
  language TEXT,
  credibility TEXT NOT NULL,        -- high | medium | low
  excerpt TEXT,
  retrieved_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  UNIQUE(person_id, url)
);
CREATE TABLE IF NOT EXISTS claims (
  id BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  person_id BIGINT NOT NULL REFERENCES people(id) ON DELETE CASCADE,
  field TEXT NOT NULL,
  value TEXT NOT NULL,
  value_am TEXT,
  start_date TEXT,
  end_date TEXT,
  status TEXT NOT NULL,             -- verified | reported | unconfirmed | disputed | unavailable
  source_ids JSONB NOT NULL DEFAULT '[]',
  note TEXT
);
CREATE TABLE IF NOT EXISTS relationships (
  id BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  person_id BIGINT NOT NULL REFERENCES people(id) ON DELETE CASCADE,
  relation TEXT NOT NULL,
  related_name TEXT NOT NULL,
  related_wikidata_id TEXT,
  status TEXT NOT NULL,
  source_ids JSONB NOT NULL DEFAULT '[]'
);
CREATE TABLE IF NOT EXISTS biographies (
  id BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  person_id BIGINT NOT NULL REFERENCES people(id) ON DELETE CASCADE,
  language TEXT NOT NULL,
  content TEXT NOT NULL,
  method TEXT NOT NULL,             -- claude | template
  model TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE TABLE IF NOT EXISTS corrections (
  id BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  person_id BIGINT REFERENCES people(id) ON DELETE SET NULL,
  kind TEXT NOT NULL,               -- correction | removal | claim_profile
  message TEXT NOT NULL,
  evidence_url TEXT,
  contact TEXT,
  status TEXT NOT NULL DEFAULT 'open',
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE TABLE IF NOT EXISTS http_cache (
  key TEXT PRIMARY KEY,
  body TEXT NOT NULL,
  fetched_at BIGINT NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_claims_person ON claims(person_id);
CREATE INDEX IF NOT EXISTS idx_sources_person ON sources(person_id);

-- Semantic search (Phase 2): one embedding per profile.
ALTER TABLE people ADD COLUMN IF NOT EXISTS embedding vector(1024);

-- Row level security: the public can read published profiles only; writes go through the server.
ALTER TABLE people ENABLE ROW LEVEL SECURITY;
ALTER TABLE sources ENABLE ROW LEVEL SECURITY;
ALTER TABLE claims ENABLE ROW LEVEL SECURITY;
ALTER TABLE relationships ENABLE ROW LEVEL SECURITY;
ALTER TABLE biographies ENABLE ROW LEVEL SECURITY;
ALTER TABLE corrections ENABLE ROW LEVEL SECURITY;
CREATE POLICY public_read_people ON people FOR SELECT USING (kind = 'public_figure');
CREATE POLICY public_read_sources ON sources FOR SELECT USING (EXISTS (SELECT 1 FROM people p WHERE p.id = person_id AND p.kind = 'public_figure'));
CREATE POLICY public_read_claims ON claims FOR SELECT USING (EXISTS (SELECT 1 FROM people p WHERE p.id = person_id AND p.kind = 'public_figure'));
CREATE POLICY public_read_rels ON relationships FOR SELECT USING (EXISTS (SELECT 1 FROM people p WHERE p.id = person_id AND p.kind = 'public_figure'));
CREATE POLICY public_read_bios ON biographies FOR SELECT USING (EXISTS (SELECT 1 FROM people p WHERE p.id = person_id AND p.kind = 'public_figure'));
-- corrections: no public policy (server-side service role only).
