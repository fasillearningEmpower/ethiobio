/** Simple, explainable source-credibility rating by domain. */
const HIGH = [
  /\.gov(\.[a-z]{2})?$/, /\.edu(\.[a-z]{2})?$/, /\.ac\.[a-z]{2}$/, /\.int$/, /(^|\.)un\.org$/,
  /(^|\.)bbc\.(co\.uk|com)$/, /(^|\.)reuters\.com$/, /(^|\.)apnews\.com$/, /(^|\.)aljazeera\.com$/,
  /(^|\.)britannica\.com$/, /(^|\.)nobelprize\.org$/, /(^|\.)olympics\.com$/, /(^|\.)worldathletics\.org$/,
  /(^|\.)nytimes\.com$/, /(^|\.)theguardian\.com$/, /(^|\.)washingtonpost\.com$/, /(^|\.)ft\.com$/,
  /(^|\.)addisstandard\.com$/, /(^|\.)thereporterethiopia\.com$/, /(^|\.)ethiopianreporter\.com$/,
  /(^|\.)fanabc\.com$/, /(^|\.)ena\.et$/, /(^|\.)ebc\.et$/, /(^|\.)press\.et$/, /(^|\.)viaf\.org$/,
  /(^|\.)loc\.gov$/, /(^|\.)iaaf\.org$/, /(^|\.)euronews\.com$/, /(^|\.)espn\.(go\.)?com$/, /(^|\.)cnn\.com$/, /(^|\.)voanews\.com$/, /(^|\.)dw\.com$/,
];
const LOW = [/(^|\.)facebook\.com$/, /(^|\.)instagram\.com$/, /(^|\.)tiktok\.com$/, /(^|\.)x\.com$/, /(^|\.)twitter\.com$/, /(^|\.)youtube\.com$/, /(^|\.)blogspot\./, /(^|\.)wordpress\.com$/, /(^|\.)medium\.com$/];

export type Credibility = "high" | "medium" | "low";

export function rateUrl(url: string): Credibility {
  let host = "";
  try { host = new URL(url).hostname.replace(/^www\./, ""); } catch { return "low"; }
  if (HIGH.some((r) => r.test(host))) return "high";
  if (LOW.some((r) => r.test(host))) return "low";
  return "medium";
}

export const credibilityNote: Record<Credibility, string> = {
  high: "Government, academic, reference or established news source",
  medium: "Community-edited or general source; check against others",
  low: "Social media or self-published; a lead, not evidence",
};
