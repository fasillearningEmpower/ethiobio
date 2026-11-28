import { describe, it, expect, beforeAll, vi } from "vitest";
import { mockFetch } from "./fixtures";
import { discover } from "@/lib/research/discover";
import { buildProfileFromWikidata } from "@/lib/research/profile";
import { getProfile, createResearchFile, addEvidence, findLocalPeople } from "@/lib/repo";
import type { BioParagraph } from "@/lib/research/biography";

beforeAll(() => { vi.stubGlobal("fetch", mockFetch()); });

describe("discovery and identity resolution", () => {
  it("keeps people, filters non-people, and ranks the Ethiopian match first", async () => {
    const r = await discover("Dr. Abebe Runner");
    expect(r.titles).toEqual(["Dr."]);
    expect(r.candidates.map((c) => c.wikidataId)).toEqual(["Q1001", "Q8000"]);
    expect(r.candidates[0].ethiopian).toBe(true);
    expect(r.candidates[1].ethiopian).toBe(false);
    expect(r.notes.join(" ")).toMatch(/non-person/);
    expect(r.links.length).toBeGreaterThan(5);
  });
});

describe("profile building", () => {
  it("stores cited claims with correct verification statuses", async () => {
    const { person } = await buildProfileFromWikidata("Q1001");
    const p = getProfile(person.slug)!;
    expect(p.person.name_am).toBe("አበበ ሯጭ");
    expect(p.person.category).toBe("Sports");
    const occ = p.claims.find((c) => c.field === "occupation")!;
    expect(occ.status).toBe("verified"); // has an external P854 reference
    expect(p.sources.some((s) => s.url.includes("worldathletics.org") && s.credibility === "high")).toBe(true);
    const births = p.claims.filter((c) => c.field === "birth_date");
    expect(births.every((c) => c.status === "disputed")).toBe(true); // two conflicting dates
    expect(p.claims.find((c) => c.field === "education")?.status).toBe("unavailable");
    expect(p.claims.find((c) => c.field === "award")?.start_date).toBe("1996");
    expect(p.claims.some((c) => c.value.includes("Q9999"))).toBe(false); // religion never extracted
    expect(p.relationships).toHaveLength(1);
    expect(p.relationships[0].relation).toBe("spouse");
    for (const c of p.claims.filter((c) => c.status !== "unavailable")) expect(JSON.parse(c.source_ids).length).toBeGreaterThan(0);
  });

  it("writes a template biography where every paragraph is cited (no AI key)", () => {
    const p = getProfile("abebe-runner")!;
    const en = JSON.parse(p.biographies.find((b) => b.language === "en")!.content) as BioParagraph[];
    const am = JSON.parse(p.biographies.find((b) => b.language === "am")!.content) as BioParagraph[];
    expect(en[0].text).toBe("Abebe Runner is an Ethiopian long-distance runner.");
    expect(en[1].text).toMatch(/sources disagree about \(18 April 1973 and 1972\)/);
    expect(en[1].inline).toBe(true);
    expect(am[0].text).toMatch(/ኢትዮጵያዊ/);
    const ids = new Set(p.sources.map((s) => s.id));
    for (const para of [...en, ...am]) { expect(para.cites.length).toBeGreaterThan(0); for (const c of para.cites) expect(ids.has(c)).toBe(true); }
    expect(p.biographies[0].method).toBe("template");
  });

  it("refreshing a profile replaces data instead of duplicating it", async () => {
    const before = getProfile("abebe-runner")!.claims.length;
    await buildProfileFromWikidata("Q1001");
    expect(getProfile("abebe-runner")!.claims.length).toBe(before);
    expect(findLocalPeople("Abebe Ranner").map((p) => p.slug)).toContain("abebe-runner");
  });

  it("rejects records that are not people", async () => {
    await expect(buildProfileFromWikidata("Q7000")).rejects.toThrow(/not a person/);
  });
});

describe("research files", () => {
  it("keeps manual evidence unconfirmed and rates social media low", () => {
    const f = createResearchFile("Dawit");
    addEvidence(f.id, { url: "https://www.facebook.com/x", title: "Facebook page", claim: "Leads a congregation" });
    const p = getProfile(f.slug)!;
    expect(p.person.kind).toBe("research_file");
    expect(p.claims[0].status).toBe("unconfirmed");
    expect(p.sources[0].credibility).toBe("low");
  });
});

import { categorise } from "@/lib/research/profile";
describe("categories", () => {
  it("uses the primary (first) occupation", () => {
    expect(categorise(["film director", "screenwriter", "writer"])).toBe("Arts & Film");
    expect(categorise(["writer", "film director"])).toBe("Literature & Media");
    expect(categorise([])).toBe("Public Life");
  });
});
