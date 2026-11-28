/**
 * Ethiopian-name helpers. Ethiopian names are usually "given name + father's
 * name (+ grandfather's name)", not family surnames, and Latin spellings of
 * the same Amharic name vary widely (Gebre / Gabre / Ghebre, Haile / Hailé,
 * Tsegaye / Tsegay / Ts'egaye). Matching must tolerate that.
 */
const ETHIOPIC = /[ሀ-፿ᎀ-᎟ⶀ-⷟꬀-꬯]/;

export const isEthiopic = (s: string) => ETHIOPIC.test(s);

const TITLES =
  /\b(pastor|rev(erend)?|dr|prof(essor)?|ato|w\/?ro|woizero|weyzero|ms|mrs|mr|abba|aba|abune|memhir|deacon|bishop|evangelist|ambassador|h\.?e\.?|sir|lij|ras|dejazmach|fitawrari|kegnazmach|grazmach|blatta|qes|kes|liqe|captain|col(onel)?|gen(eral)?|eng(ineer)?)\.?\s+/gi;
const AMHARIC_TITLES = /(ፓስተር|ፓ\/ር|ዶ\/ር|ዶክተር|ፕሮፌሰር|ፕ\/ር|አቶ|ወ\/ሮ|ወይዘሮ|ወ\/ሪት|መምህር|ቄስ|አባ|ዲያቆን|ኢንጂነር|ኢ\/ር)\s*/g;

/** Strip honorifics/titles; returns the name and the titles found. */
export function stripTitles(raw: string): { name: string; titles: string[] } {
  const titles: string[] = [];
  const name = raw
    .replace(TITLES, (m) => (titles.push(m.trim()), ""))
    .replace(AMHARIC_TITLES, (m) => (titles.push(m.trim()), ""))
    .replace(/\s+/g, " ")
    .trim();
  return { name, titles };
}

/** Fold a Latin-script Ethiopian name to a spelling-tolerant key. */
export function foldLatin(s: string): string {
  return s
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .toLowerCase()
    .replace(/[''`ʼʻ’]/g, "")
    .replace(/[^a-z\s-]/g, " ")
    .replace(/-/g, " ")
    .replace(/gh/g, "g")
    .replace(/ph/g, "f")
    .replace(/ts|tz|ç/g, "s")
    .replace(/ch/g, "c")
    .replace(/sh/g, "s")
    .replace(/[aeiouy]+/g, "a") // vowels are the least stable part of transliteration
    .replace(/(.)\1+/g, "$1") // double letters
    .replace(/\s+/g, " ")
    .trim();
}

export function nameTokens(s: string): string[] {
  const { name } = stripTitles(s);
  return isEthiopic(name)
    ? name.split(/[\s፡]+/).filter(Boolean)
    : foldLatin(name).split(" ").filter((t) => t.length > 1);
}

/**
 * 0..1 similarity between a query and a candidate name/alias, comparing
 * folded tokens. Token order is ignored (people search "father's name" first).
 */
export function nameSimilarity(query: string, candidate: string): number {
  const q = nameTokens(query);
  const c = nameTokens(candidate);
  if (!q.length || !c.length) return 0;
  // Consonant skeleton: "gebrselassie" and "gebreselassie" both become "gbrsls".
  const skel = (t: string) => (isEthiopic(t) ? t : t.replace(/a/g, ""));
  const same = (t: string, x: string) =>
    x === t || (skel(t).length >= 3 && skel(t) === skel(x)) || (t.length > 3 && (x.startsWith(t) || t.startsWith(x)));
  let hit = 0;
  for (const t of q) if (c.some((x) => same(t, x))) hit++;
  const coverage = hit / q.length;
  const extra = Math.max(0, c.length - q.length) * 0.05; // small penalty for longer names
  return Math.max(0, Math.min(1, coverage - extra));
}

export function bestNameSimilarity(query: string, names: (string | undefined | null)[]): number {
  return Math.max(0, ...names.filter(Boolean).map((n) => nameSimilarity(query, n as string)));
}

export function slugify(s: string): string {
  const base = s
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "");
  return base || "person";
}

const MONTHS = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"];
/** "1973-04-18" -> "18 April 1973"; "1973-04" -> "April 1973"; "1959" -> "1959"; "-500" -> "500 BC". */
export function humanDate(v: string | null | undefined): string {
  if (!v) return "";
  const m = /^(-?)(\d{1,4})(?:-(\d\d))?(?:-(\d\d))?$/.exec(v);
  if (!m) return v;
  const year = m[1] ? `${m[2]} BC` : m[2];
  const month = m[3] && m[3] !== "00" ? MONTHS[Number(m[3]) - 1] : "";
  const day = m[4] && m[4] !== "00" ? String(Number(m[4])) : "";
  return [day, month, year].filter(Boolean).join(" ");
}
/** Preposition for a date: "on 18 April 1973" vs "in 1959". */
export const datePhrase = (v: string) => (/^-?\d{1,4}-\d\d-\d\d$/.test(v) && !v.endsWith("-00") ? `on ${humanDate(v)}` : `in ${humanDate(v)}`);
