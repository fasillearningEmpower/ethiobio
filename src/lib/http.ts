import { config } from "./config";
import { getDb } from "./db";

const DAY = 24 * 60 * 60 * 1000;

/**
 * GET JSON with a proper User-Agent, a SQLite response cache (polite to
 * Wikimedia and fast for repeat searches) and backoff on HTTP 429/503.
 */
export async function getJson<T = unknown>(
  url: string,
  opts: { ttlMs?: number; headers?: Record<string, string>; retries?: number } = {},
): Promise<T> {
  const ttl = opts.ttlMs ?? DAY;
  const db = getDb();
  const cached = db.prepare("SELECT body, fetched_at FROM http_cache WHERE key = ?").get(url) as
    | { body: string; fetched_at: number }
    | undefined;
  if (cached && Date.now() - cached.fetched_at < ttl) return JSON.parse(cached.body) as T;

  const retries = opts.retries ?? 5;
  let lastErr: unknown;
  for (let attempt = 0; attempt <= retries; attempt++) {
    try {
      const res = await fetch(url, {
        headers: { "User-Agent": config.userAgent, Accept: "application/json", ...opts.headers },
        signal: AbortSignal.timeout(15000),
      });
      if (res.status === 429 || res.status === 503) {
        const wait = Number(res.headers.get("retry-after")) * 1000 || 800 * 2 ** attempt;
        lastErr = new Error(`HTTP ${res.status}`);
        await new Promise((r) => setTimeout(r, Math.min(wait, 8000)));
        continue;
      }
      if (!res.ok) throw new Error(`HTTP ${res.status} for ${new URL(url).host}`);
      const body = await res.text();
      db.prepare("INSERT OR REPLACE INTO http_cache (key, body, fetched_at) VALUES (?, ?, ?)").run(url, body, Date.now());
      return JSON.parse(body) as T;
    } catch (e) {
      lastErr = e;
      if (attempt < retries) await new Promise((r) => setTimeout(r, 500 * 2 ** attempt));
    }
  }
  if (cached) return JSON.parse(cached.body) as T; // stale beats nothing
  throw lastErr instanceof Error ? lastErr : new Error(String(lastErr));
}
