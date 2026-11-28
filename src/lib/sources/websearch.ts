import { config } from "../config";
import { getJson } from "../http";

export interface WebHit { title: string; url: string; snippet: string; source: string }

/** Optional general web search (Brave Search API). Returns [] when no key is configured. */
export async function webSearch(q: string, count = 8): Promise<WebHit[]> {
  if (!config.braveKey) return [];
  const data = await getJson<{ web?: { results?: { title: string; url: string; description?: string; meta_url?: { hostname?: string } }[] } }>(
    `https://api.search.brave.com/res/v1/web/search?${new URLSearchParams({ q, count: String(count), safesearch: "strict" })}`,
    { headers: { "X-Subscription-Token": config.braveKey }, ttlMs: 6 * 3600 * 1000 },
  );
  return (data.web?.results ?? []).map((r) => ({
    title: r.title.replace(/<[^>]+>/g, ""),
    url: r.url,
    snippet: (r.description ?? "").replace(/<[^>]+>/g, ""),
    source: r.meta_url?.hostname ?? new URL(r.url).hostname,
  }));
}

/** Public discovery links (not API integrations). */
export function discoveryLinks(name: string) {
  const q = (s: string) => encodeURIComponent(s);
  const n = `"${name}"`;
  return [
    { name: "Google", url: `https://www.google.com/search?q=${q(`${n} Ethiopia`)}` },
    { name: "Google News", url: `https://news.google.com/search?q=${q(`${n} Ethiopia`)}` },
    { name: "Google Scholar", url: `https://scholar.google.com/scholar?q=${q(n)}` },
    { name: "YouTube", url: `https://www.youtube.com/results?search_query=${q(`${name} Ethiopia`)}` },
    { name: "Facebook", url: `https://www.google.com/search?q=${q(`site:facebook.com ${n}`)}` },
    { name: "Instagram", url: `https://www.google.com/search?q=${q(`site:instagram.com ${n}`)}` },
    { name: "TikTok", url: `https://www.google.com/search?q=${q(`site:tiktok.com ${n}`)}` },
    { name: "LinkedIn", url: `https://www.google.com/search?q=${q(`site:linkedin.com/in ${n}`)}` },
    { name: "X", url: `https://www.google.com/search?q=${q(`site:x.com ${n}`)}` },
  ];
}
