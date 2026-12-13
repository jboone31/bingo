import fc from "fast-check";
import { describe, expect, it } from "vitest";
import { dropDuplicates, textKey } from "./duplicates";

const row = (text: string, submitter = "", category = "") => ({
  text,
  submitter,
  category,
});

describe("textKey", () => {
  it("ignores case and extra spaces", () => {
    expect(textKey("  Team   X wins ")).toBe(textKey("team x WINS"));
    expect(textKey("a b")).not.toBe(textKey("ab"));
  });
});

describe("dropDuplicates", () => {
  it("keeps the first of repeated text, in file order", () => {
    const rows = [row("A", "Sam"), row("B"), row("a ", "Alex"), row("C")];
    const result = dropDuplicates(rows, []);
    expect(result.rows.map((r) => r.text)).toEqual(["A", "B", "C"]);
    expect(result.rows[0].submitter).toBe("Sam");
    expect(result.skipped).toBe(1);
  });

  it("skips rows already in the pool, whatever their submitter or category", () => {
    const result = dropDuplicates(
      [row("Team X wins", "Alex", "Sports"), row("New")],
      ["team  x wins"],
    );
    expect(result.rows.map((r) => r.text)).toEqual(["New"]);
    expect(result.skipped).toBe(1);
  });

  it("keeps everything when nothing repeats", () => {
    const rows = [row("A"), row("B")];
    expect(dropDuplicates(rows, ["C"])).toEqual({ rows, skipped: 0 });
  });

  it("leaves distinct texts, counts every skip, and is idempotent", () => {
    fc.assert(
      fc.property(
        fc.array(fc.string({ maxLength: 4 }), { maxLength: 30 }),
        fc.array(fc.string({ maxLength: 4 }), { maxLength: 10 }),
        (texts, existing) => {
          const input = texts.map((t) => row(t));
          const result = dropDuplicates(input, existing);
          const keys = result.rows.map((r) => textKey(r.text));
          expect(new Set(keys).size).toBe(keys.length);
          for (const e of existing) expect(keys).not.toContain(textKey(e));
          expect(result.rows.length + result.skipped).toBe(input.length);
          expect(dropDuplicates(result.rows, existing).skipped).toBe(0);
        },
      ),
      { numRuns: 200 },
    );
  });
});
