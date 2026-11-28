import Anthropic from "@anthropic-ai/sdk";
import { z } from "zod/v4";
import { zodOutputFormat } from "@anthropic-ai/sdk/helpers/zod";
import { config } from "../config";
import { humanDate, datePhrase } from "../names";
import { getProfile, saveBiography, type Profile, type ClaimRow } from "../repo";

/** A biography is stored as JSON paragraphs; each paragraph cites source row IDs. */
/** `inline: true` sentences are rendered inside the same paragraph as the previous one. */
export interface BioParagraph { text: string; cites: number[]; inline?: boolean }

const usable = (c: ClaimRow) => c.status === "verified" || c.status === "reported" || c.status === "disputed";
const ids = (c: ClaimRow) => JSON.parse(c.source_ids) as number[];
const uniq = <T,>(a: T[]) => [...new Set(a)];

function list(items: string[]): string {
  if (items.length <= 1) return items[0] ?? "";
  return `${items.slice(0, -1).join(", ")} and ${items.at(-1)}`;
}
function firstSentences(text: string, n: number, sep: RegExp) {
  const parts = text.split(sep).map((s) => s.trim()).filter(Boolean);
  return parts.slice(0, n);
}

/** Deterministic, fully cited biography built only from stored claims. Used when no LLM key is set or the LLM output fails validation. */
export function templateBiography(p: Profile): { en: BioParagraph[]; am: BioParagraph[] } {
  const by = (field: string) => p.claims.filter((c) => c.field === field && usable(c));
  const cites = (cs: ClaimRow[]) => uniq(cs.flatMap(ids));
  const name = p.person.name_en;
  const dead = by("death_date").length > 0;
  const occ = by("occupation");
  const eth = by("citizenship").filter((c) => /ethiopia/i.test(c.value));
  const sentences: BioParagraph[] = [];
  const wd = p.sources.find((s) => s.source_type === "wikidata");

  if (occ.length) {
    const adj = eth.length ? "an Ethiopian " : "a ";
    // Drop generic occupations already implied by a more specific one ("runner" vs "marathon runner").
    const all = uniq(occ.map((c) => c.value));
    const occs = all.filter((o) => !all.some((x) => x !== o && x.toLowerCase().includes(o.toLowerCase()))).slice(0, 3);
    const article = eth.length ? adj : /^[aeiou]/i.test(occs[0]) ? "an " : "a ";
    sentences.push({ text: `${name} ${dead ? "was" : "is"} ${article}${list(occs)}.`, cites: cites([...occ.slice(0, 4), ...eth]) });
  } else if (p.person.description_en && wd) {
    sentences.push({ text: `${name} is described in Wikidata as "${p.person.description_en}".`, cites: [wd.id] });
  }
  const bd = by("birth_date"), bp = by("birth_place");
  if (bd.length || bp.length) {
    const disputed = bd.some((c) => c.status === "disputed");
    const date = bd.length ? (disputed ? `on a date sources disagree about (${list(uniq(bd.map((c) => humanDate(c.value))))})` : datePhrase(bd[0].value)) : "";
    const place = bp.length ? ` in ${bp[0].value}` : "";
    sentences.push({ text: `Born${date ? ` ${date}` : ""}${place}.`, cites: cites([...bd, ...bp]) });
  }
  const dd = by("death_date"), dp = by("death_place");
  if (dd.length) sentences.push({ text: `Died ${datePhrase(dd[0].value)}${dp.length ? ` in ${dp[0].value}` : ""}.`, cites: cites([...dd, ...dp]) });
  const ed = by("education");
  if (ed.length) sentences.push({ text: `Educated at ${list(ed.map((c) => c.value))}.`, cites: cites(ed) });
  const pos = by("position");
  if (pos.length) {
    const fmt = (c: ClaimRow) => c.value + (c.start_date ? ` (${c.start_date.slice(0, 4)}${c.end_date ? `–${c.end_date.slice(0, 4)}` : ""})` : "");
    sentences.push({ text: `Positions held include ${list(pos.slice(0, 6).map(fmt))}.`, cites: cites(pos.slice(0, 6)) });
  }
  const assoc = [...by("employer"), ...by("team"), ...by("member_of")];
  if (assoc.length) sentences.push({ text: `Associated organisations include ${list(uniq(assoc.slice(0, 6).map((c) => c.value)))}.`, cites: cites(assoc.slice(0, 6)) });
  const works = by("notable_work");
  if (works.length) sentences.push({ text: `Notable works include ${list(works.slice(0, 5).map((c) => c.value))}.`, cites: cites(works.slice(0, 5)) });
  const aw = by("award");
  if (aw.length) {
    const fmt = (c: ClaimRow) => c.value + (c.start_date ? ` (${c.start_date.slice(0, 4)})` : "");
    sentences.push({ text: `Honours include ${list(aw.slice(0, 6).map(fmt))}.`, cites: cites(aw.slice(0, 6)) });
  }
  // One paragraph; each sentence carries its own citations.
  const en: BioParagraph[] = sentences.map((s, i) => ({ ...s, inline: i > 0 }));
  const wen = p.sources.find((s) => s.source_type === "wikipedia" && s.language === "en");
  if (wen?.excerpt) en.push({ text: `Wikipedia summary: “${firstSentences(wen.excerpt, 2, /(?<=[.!?])\s+(?=[A-Z])/).join(" ")}”`, cites: [wen.id] });

  const am: BioParagraph[] = [];
  const wam = p.sources.find((s) => s.source_type === "wikipedia" && s.language === "am");
  if (wam?.excerpt) am.push({ text: firstSentences(wam.excerpt, 3, /(?<=።)\s*/).join(" "), cites: [wam.id] });
  else if (p.person.name_am && p.person.description_am && wd) am.push({ text: `${p.person.name_am}፦ ${p.person.description_am}።`, cites: [wd.id] });
  return { en, am };
}

/* ---------------- Claude-written biography ---------------- */
const Para = z.object({ text: z.string(), sources: z.array(z.number().int()) });
const BioSchema = z.object({ english: z.array(Para), amharic: z.array(Para) });

const SYSTEM = `You write short, neutral, encyclopedic biographies for EthioBio, a knowledge platform about Ethiopian people.
Rules:
- Use ONLY the facts in the numbered claims and source excerpts provided. Never add outside knowledge, guesses or flattering language.
- Every paragraph must list the numbers of the sources that support it. Cite only sources whose content supports that paragraph.
- Ignore claims marked unconfirmed or unavailable. If a claim is marked disputed, say neutrally that sources disagree.
- Do not mention religion, ethnicity, health, home address or private family details unless they appear in the claims list.
- English: 2 to 4 paragraphs, plain language. Amharic: a faithful Amharic version of the same content, in natural Ethiopic script; keep names in their standard Amharic spelling where an Amharic label is given.`;

function buildPrompt(p: Profile) {
  const num = new Map(p.sources.map((s, i) => [s.id, i + 1]));
  const src = p.sources.map((s, i) => `[${i + 1}] ${s.title} — ${s.url}${s.excerpt ? `\nExcerpt: ${s.excerpt.slice(0, 1500)}` : ""}`).join("\n\n");
  const claims = p.claims.filter((c) => c.status !== "unavailable").map((c) =>
    `- ${c.field}: ${c.value}${c.value_am ? ` (Amharic: ${c.value_am})` : ""}${c.start_date ? ` from ${c.start_date}` : ""}${c.end_date ? ` to ${c.end_date}` : ""} — status: ${c.status} — sources: ${ids(c).map((i) => num.get(i)).filter(Boolean).join(", ")}`).join("\n");
  const rels = p.relationships.map((r) => `- ${r.relation}: ${r.related_name} — status: ${r.status}`).join("\n");
  return {
    num,
    text: `Person: ${p.person.name_en}${p.person.name_am ? ` (${p.person.name_am})` : ""}\n\nCLAIMS\n${claims || "(none)"}\n\nDOCUMENTED RELATIONSHIPS\n${rels || "(none)"}\n\nSOURCES\n${src}`,
  };
}

export async function claudeBiography(p: Profile): Promise<{ en: BioParagraph[]; am: BioParagraph[] } | null> {
  if (!config.anthropicKey) return null;
  const client = new Anthropic({ apiKey: config.anthropicKey });
  const { num, text } = buildPrompt(p);
  const byNumber = new Map([...num].map(([id, n]) => [n, id]));
  try {
    const res = await client.messages.parse({
      model: config.anthropicModel,
      max_tokens: 16000,
      output_config: { effort: "medium", format: zodOutputFormat(BioSchema) },
      system: SYSTEM,
      messages: [{ role: "user", content: text }],
    });
    if (res.stop_reason === "refusal" || !res.parsed_output) return null;
    // Validation: keep only paragraphs whose citations point at real sources.
    const clean = (ps: z.infer<typeof Para>[]) =>
      ps.map((x) => ({ text: x.text.trim(), cites: uniq(x.sources.map((n) => byNumber.get(n)).filter((v): v is number => v !== undefined)) }))
        .filter((x) => x.text && x.cites.length);
    const out = { en: clean(res.parsed_output.english), am: clean(res.parsed_output.amharic) };
    return out.en.length ? out : null;
  } catch (e) {
    if (e instanceof Anthropic.AuthenticationError) console.error("EthioBio: ANTHROPIC_API_KEY was rejected");
    else if (e instanceof Anthropic.RateLimitError) console.error("EthioBio: Claude rate limit; using template biography");
    else if (e instanceof Anthropic.APIError) console.error(`EthioBio: Claude API error ${e.status}`);
    else console.error("EthioBio: biography generation failed", e);
    return null;
  }
}

export async function writeBiographies(slug: string) {
  const p = await getProfile(slug);
  if (!p) return;
  const ai = await claudeBiography(p);
  const bio = ai ?? templateBiography(p);
  const method = ai ? "claude" : "template";
  await saveBiography(p.person.id, "en", JSON.stringify(bio.en), method, ai ? config.anthropicModel : null);
  await saveBiography(p.person.id, "am", JSON.stringify(bio.am), bio.am.length ? method : "none", ai ? config.anthropicModel : null);
}
