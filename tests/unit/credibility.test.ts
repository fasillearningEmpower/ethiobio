import { describe, it, expect } from "vitest";
import { rateUrl } from "@/lib/research/credibility";

describe("source credibility", () => {
  it("rates government, academic and established news high", () => {
    for (const u of ["https://www.moe.gov.et/x", "https://aau.edu.et/p", "https://www.bbc.co.uk/news/1", "https://www.worldathletics.org/a", "https://addisstandard.com/x"]) expect(rateUrl(u)).toBe("high");
  });
  it("rates social media low and unknown sites medium", () => {
    expect(rateUrl("https://www.facebook.com/someone")).toBe("low");
    expect(rateUrl("https://www.tiktok.com/@x")).toBe("low");
    expect(rateUrl("https://example-church.org/about")).toBe("medium");
    expect(rateUrl("not a url")).toBe("low");
  });
});
