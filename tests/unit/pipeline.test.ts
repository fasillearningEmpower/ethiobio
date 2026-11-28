import { describe, it, expect } from "vitest";
import { pipelineSuite } from "./pipeline.shared";

// SQLite (local development driver).
pipelineSuite();

import { categorise } from "@/lib/research/profile";
describe("categories", () => {
  it("uses the primary (first) occupation", () => {
    expect(categorise(["film director", "screenwriter", "writer"])).toBe("Arts & Film");
    expect(categorise(["writer", "film director"])).toBe("Literature & Media");
    expect(categorise([])).toBe("Public Life");
  });
});
