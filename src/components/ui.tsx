import type { ClaimStatus } from "@/lib/repo";

const STATUS: Record<ClaimStatus, { label: string; am: string; cls: string; help: string }> = {
  verified: { label: "Verified", am: "የተረጋገጠ", cls: "bg-emerald-50 text-emerald-800 border-emerald-200", help: "Backed by an independent cited reference" },
  reported: { label: "Reported", am: "የተዘገበ", cls: "bg-sky-50 text-sky-800 border-sky-200", help: "Stated by a credible public source; not independently confirmed" },
  unconfirmed: { label: "Unconfirmed", am: "ያልተረጋገጠ", cls: "bg-amber-50 text-amber-800 border-amber-200", help: "A lead awaiting editorial review" },
  disputed: { label: "Disputed", am: "አከራካሪ", cls: "bg-rose-50 text-rose-800 border-rose-200", help: "Sources disagree" },
  unavailable: { label: "Unavailable", am: "መረጃ የለም", cls: "bg-stone-100 text-stone-600 border-stone-200", help: "No source found yet" },
};

export function StatusBadge({ status }: { status: ClaimStatus }) {
  const s = STATUS[status] ?? STATUS.unconfirmed;
  return (
    <span title={s.help} className={`inline-block whitespace-nowrap rounded-full border px-2 py-0.5 text-xs font-semibold ${s.cls}`}>
      {s.label}
    </span>
  );
}
export const STATUS_INFO = STATUS;

export function CredibilityBadge({ level }: { level: string }) {
  const cls = level === "high" ? "bg-emerald-50 text-emerald-800" : level === "low" ? "bg-rose-50 text-rose-800" : "bg-stone-100 text-stone-700";
  return <span className={`rounded px-1.5 py-0.5 text-[11px] font-semibold uppercase tracking-wide ${cls}`}>{level} credibility</span>;
}

export function Avatar({ name, image }: { name: string; image?: string | null }) {
  // Initials sit underneath; the photo (if any) is a background layer, so a failed image load still shows initials.
  const initials = name.split(/\s+/).slice(0, 2).map((w) => w[0]).join("");
  return (
    <div className="relative grid h-20 w-20 shrink-0 place-items-center overflow-hidden rounded-full bg-[#e0eadf] font-serif text-2xl font-bold text-green-800 sm:h-28 sm:w-28">
      <span aria-hidden>{initials}</span>
      {image && <span role="img" aria-label={`Photo of ${name}`} className="absolute inset-0 bg-cover bg-top" style={{ backgroundImage: `url("${image.replace(/"/g, "%22")}")` }} />}
    </div>
  );
}

export function SearchBox({ defaultValue = "", big = false }: { defaultValue?: string; big?: boolean }) {
  return (
    <form action="/search" className={`flex flex-col gap-2 sm:flex-row ${big ? "mt-6" : ""}`} role="search">
      <input name="q" required maxLength={200} defaultValue={defaultValue} className="field flex-1" placeholder="Name in English or Amharic — e.g. Aster Aweke, ኃይሌ ገብረሥላሴ" aria-label="Search for a person" />
      <button className="btn">Search</button>
    </form>
  );
}
