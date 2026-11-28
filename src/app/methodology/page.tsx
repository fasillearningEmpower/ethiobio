import type { Metadata } from "next";
import { STATUS_INFO, StatusBadge } from "@/components/ui";
import { connectorStatus } from "@/lib/config";
import { credibilityNote } from "@/lib/research/credibility";
import type { ClaimStatus } from "@/lib/repo";

export const metadata: Metadata = { title: "How we verify" };

export default async function Methodology({ searchParams }: { searchParams: Promise<{ sent?: string }> }) {
  const { sent } = await searchParams;
  return (
    <div className="mt-2 max-w-3xl">
      {sent && <p className="mb-4 rounded-lg bg-emerald-50 p-3 text-emerald-900">Thank you. Your request has been sent to the editors.</p>}
      <h1 className="font-serif text-4xl">How EthioBio verifies information</h1>
      <p className="mt-4 leading-7">EthioBio researches people from public sources, extracts individual facts, links every fact to where it came from, and labels how well it is supported. Biographies are written only from those labelled facts.</p>
      <h2 className="mt-8 font-serif text-2xl">Verification labels</h2>
      <ul className="mt-3 space-y-2">{(Object.keys(STATUS_INFO) as ClaimStatus[]).map((k) => <li key={k} className="flex gap-3"><StatusBadge status={k} /><span>{STATUS_INFO[k].help}. <span className="text-muted" lang="am">{STATUS_INFO[k].am}</span></span></li>)}</ul>
      <h2 className="mt-8 font-serif text-2xl">Source credibility</h2>
      <ul className="mt-3 list-disc space-y-1 pl-5">{Object.entries(credibilityNote).map(([k, v]) => <li key={k}><b className="capitalize">{k}:</b> {v}</li>)}</ul>
      <h2 className="mt-8 font-serif text-2xl">Identity and Ethiopian names</h2>
      <p className="mt-3 leading-7">Ethiopian names are usually a given name followed by the father&apos;s name, and Latin spellings vary (Gebre, Gabre, Ghebre). EthioBio matches spelling variants and Amharic script, sets titles such as Dr, Ato or Pastor aside, and never merges two records just because the names match. When several people share a name, you choose.</p>
      <h2 className="mt-8 font-serif text-2xl">What we never publish</h2>
      <p className="mt-3 leading-7">Private addresses, phone numbers, email addresses, private family information, health, religion or ethnicity of private individuals, and any relationship not documented in a credible public source. People who are not public figures appear only if they choose to share a professional biography.</p>
      <h2 className="mt-8 font-serif text-2xl">Corrections, removals and claiming a profile</h2>
      <p className="mt-3 leading-7">Every profile has a form for corrections, removal requests and profile claims. Editors review each request. Paid or sponsored listings, when introduced, will be clearly labelled and will never change a fact&apos;s verification status.</p>
      <h2 className="mt-8 font-serif text-2xl">Connected sources today</h2>
      <ul className="mt-3 list-disc space-y-1 pl-5">{connectorStatus().map((c) => <li key={c.name}><b>{c.name}</b> — {c.status}. {c.note}.</li>)}</ul>
    </div>
  );
}
