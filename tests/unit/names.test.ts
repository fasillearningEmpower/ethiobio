import { describe, it, expect } from "vitest";
import { stripTitles, foldLatin, nameSimilarity, isEthiopic, slugify } from "@/lib/names";

describe("Ethiopian name handling", () => {
  it("sets English and Amharic titles aside", () => {
    expect(stripTitles("Pastor Dawit").name).toBe("Dawit");
    expect(stripTitles("Dr. Aklilu Lemma")).toEqual({ name: "Aklilu Lemma", titles: ["Dr."] });
    expect(stripTitles("ፓስተር ዳዊት").name).toBe("ዳዊት");
    expect(stripTitles("Ato Tilahun Gessesse").name).toBe("Tilahun Gessesse");
  });
  it("folds common transliteration variants to the same key", () => {
    expect(foldLatin("Gebre")).toBe(foldLatin("Gabre"));
    expect(foldLatin("Ghebre")).toBe(foldLatin("Gebre"));
    expect(foldLatin("Hailé")).toBe(foldLatin("Haile"));
    expect(foldLatin("Tsegaye")).toBe(foldLatin("Segaye"));
    expect(foldLatin("Gessesse")).toBe(foldLatin("Gesese"));
  });
  it("scores name similarity tolerant of spelling and order", () => {
    expect(nameSimilarity("Haile Gebrselassie", "Haile Gebreselassie")).toBeGreaterThan(0.9);
    expect(nameSimilarity("Gebrselassie Haile", "Haile Gebrselassie")).toBe(1);
    expect(nameSimilarity("Aster Aweke", "Haile Gebrselassie")).toBe(0);
    expect(nameSimilarity("ኃይሌ ገብረሥላሴ", "ኃይሌ ገብረሥላሴ")).toBe(1);
  });
  it("detects Ethiopic script and makes safe slugs", () => {
    expect(isEthiopic("አስቴር")).toBe(true);
    expect(isEthiopic("Aster")).toBe(false);
    expect(slugify("Tsegaye Gabre-Medhin")).toBe("tsegaye-gabre-medhin");
    expect(slugify("አስቴር")).toBe("person");
  });
});

import { humanDate, datePhrase } from "@/lib/names";
describe("dates", () => {
  it("formats Wikidata precisions for people", () => {
    expect(humanDate("1973-04-18")).toBe("18 April 1973");
    expect(humanDate("1973-04")).toBe("April 1973");
    expect(datePhrase("1959")).toBe("in 1959");
    expect(datePhrase("1973-04-18")).toBe("on 18 April 1973");
  });
});
