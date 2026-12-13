import fc from "fast-check";
import { describe, expect, it } from "vitest";
import {
  formatSubmitters,
  normalizeSubmitters,
  splitSubmitters,
  submitterKey,
  submitterKeys,
} from "./submitters";

describe("splitSubmitters", () => {
  it("trims, collapses spaces, and drops empty and repeated names", () => {
    expect(splitSubmitters(" Sam ;Alex  Jones;; sam ;")).toEqual([
      "Sam",
      "Alex Jones",
    ]);
    expect(splitSubmitters("")).toEqual([]);
    expect(splitSubmitters(" ; ")).toEqual([]);
  });

  it("treats a value with no semicolon as one name, commas included", () => {
    expect(splitSubmitters("Sam, Alex")).toEqual(["Sam, Alex"]);
  });
});

describe("normalizeSubmitters and formatSubmitters", () => {
  it("stores with '; ' and shows with ', '", () => {
    expect(normalizeSubmitters("Sam;Alex")).toBe("Sam; Alex");
    expect(formatSubmitters("Sam; Alex")).toBe("Sam, Alex");
    expect(formatSubmitters("")).toBe("");
  });

  it("is idempotent and leaves no semicolon inside a name", () => {
    fc.assert(
      fc.property(fc.string(), (raw) => {
        const once = normalizeSubmitters(raw);
        expect(normalizeSubmitters(once)).toBe(once);
        for (const name of splitSubmitters(once)) {
          expect(name.includes(";")).toBe(false);
          expect(name).toBe(name.trim());
        }
      }),
      { numRuns: 200 },
    );
  });
});

describe("keys", () => {
  it("lowers case and collapses spaces", () => {
    expect(submitterKey("  Sam   Jones ")).toBe("sam jones");
    expect(submitterKeys("Sam; ALEX")).toEqual(["sam", "alex"]);
  });

  it("matches whole names only", () => {
    expect(submitterKeys("Samantha; Alex")).not.toContain("sam");
  });
});
