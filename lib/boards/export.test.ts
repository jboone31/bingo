import fc from "fast-check";
import { describe, expect, it } from "vitest";
import { parseCsv } from "@/lib/pool/csv";
import {
  RESULT_COLUMNS,
  fileSlug,
  positionKey,
  resultRows,
  resultsCsv,
  safeCell,
  type ResultsInput,
} from "./export";
import {
  SQUARE_FONT_MAX,
  imageText,
  squareFont,
  textSize,
  truncate,
} from "./fit";

const base: ResultsInput = {
  groups: [
    { number: 1, members: [{ userId: "a", name: "Ada" }] },
    { number: 2, members: [{ userId: "b", name: "Bo" }] },
  ],
  picks: [
    {
      group: 2,
      pickNumber: 1,
      round: 1,
      userId: "b",
      submissionId: "s1",
      auto: true,
      madeAt: "2026-03-01T19:00:01.000Z",
    },
    {
      group: 1,
      pickNumber: 1,
      round: 1,
      userId: "a",
      submissionId: "s1",
      auto: false,
      madeAt: "2026-03-01T19:00:00.000Z",
    },
    {
      group: 1,
      pickNumber: 2,
      round: 2,
      userId: "a",
      submissionId: "s2",
      auto: false,
      madeAt: "2026-03-01T19:01:00.000Z",
    },
  ],
  positions: new Map([
    [positionKey("a", 1), 12],
    [positionKey("a", 2), 0],
    [positionKey("b", 1), 12],
  ]),
  pool: [
    { id: "s1", text: "Rain", submitter: "Sam", category: "Weather" },
    { id: "s2", text: "=SUM(A1)", submitter: "", category: "" },
    { id: "s3", text: "Nobody took me", submitter: "Cy", category: "Misc." },
  ],
};

describe("resultRows", () => {
  it("lists picks by group then pick, then squares drafted in no group", () => {
    const rows = resultRows(base);
    expect(rows).toEqual([
      [
        "drafted",
        "1",
        "1",
        "1",
        "Ada",
        "Rain",
        "Sam",
        "Weather",
        "no",
        "3",
        "3",
        "2026-03-01T19:00:00.000Z",
      ],
      [
        "drafted",
        "1",
        "2",
        "2",
        "Ada",
        "=SUM(A1)",
        "",
        "",
        "no",
        "1",
        "1",
        "2026-03-01T19:01:00.000Z",
      ],
      [
        "drafted",
        "2",
        "1",
        "1",
        "Bo",
        "Rain",
        "Sam",
        "Weather",
        "yes",
        "3",
        "3",
        "2026-03-01T19:00:01.000Z",
      ],
      [
        "undrafted",
        "",
        "",
        "",
        "",
        "Nobody took me",
        "Cy",
        "Misc.",
        "",
        "",
        "",
        "",
      ],
    ]);
    expect(RESULT_COLUMNS).toHaveLength(12);
  });

  it("covers every pick once and exactly the untaken squares", () => {
    fc.assert(
      fc.property(
        fc.integer({ min: 1, max: 30 }),
        fc.array(
          fc.record({
            g: fc.integer({ min: 1, max: 3 }),
            s: fc.integer({ min: 0, max: 29 }),
          }),
          {
            maxLength: 40,
          },
        ),
        (poolSize, raw) => {
          const pool = Array.from({ length: poolSize }, (_, i) => ({
            id: `s${i}`,
            text: `T${i}`,
            submitter: "",
            category: "",
          }));
          const picks = raw
            .filter((r) => r.s < poolSize)
            .map((r, i) => ({
              group: r.g,
              pickNumber: i + 1,
              round: 1,
              userId: "u",
              submissionId: `s${r.s}`,
              auto: false,
              madeAt: "",
            }));
          const rows = resultRows({
            groups: [],
            picks,
            positions: new Map(),
            pool,
          });
          expect(rows.every((r) => r.length === 12)).toBe(true);
          expect(rows.filter((r) => r[0] === "drafted")).toHaveLength(
            picks.length,
          );
          const taken = new Set(picks.map((p) => p.submissionId));
          const undrafted = rows
            .filter((r) => r[0] === "undrafted")
            .map((r) => r[5]);
          expect(undrafted).toEqual(
            pool.filter((s) => !taken.has(s.id)).map((s) => s.text),
          );
        },
      ),
      { numRuns: 150 },
    );
  });
});

describe("resultsCsv", () => {
  it("neutralizes formulas and parses back to the same cells", () => {
    const csv = resultsCsv(base);
    const parsed = parseCsv(csv);
    expect(parsed.ok).toBe(true);
    if (!parsed.ok) return;
    expect(parsed.records[0].fields).toEqual([...RESULT_COLUMNS]);
    expect(parsed.records[2].fields[5]).toBe("'=SUM(A1)");
  });

  it("never leaves a cell starting with = + - or @, and round-trips any text", () => {
    fc.assert(
      fc.property(
        fc.array(fc.string({ maxLength: 20 }), { minLength: 1, maxLength: 5 }),
        (texts) => {
          const pool = texts.map((text, i) => ({
            id: `s${i}`,
            text,
            submitter: text,
            category: "",
          }));
          const csv = resultsCsv({
            groups: [],
            picks: [],
            positions: new Map(),
            pool,
          });
          const parsed = parseCsv(csv);
          expect(parsed.ok).toBe(true);
          if (!parsed.ok) return;
          const cells = parsed.records.slice(1).flatMap((r) => r.fields);
          expect(cells.every((c) => !/^[=+\-@]/.test(c))).toBe(true);
          parsed.records
            .slice(1)
            .forEach((r, i) => expect(r.fields[5]).toBe(safeCell(texts[i])));
        },
      ),
      { numRuns: 150 },
    );
  });
});

describe("fileSlug", () => {
  it("makes safe file names", () => {
    expect(fileSlug("Office 2026", "Sam O'Neil")).toBe(
      "office-2026-sam-o-neil",
    );
    expect(fileSlug("Café Crème")).toBe("cafe-creme");
    expect(fileSlug("!!!")).toBe("board");
    fc.assert(
      fc.property(fc.string(), fc.string(), (a, b) => {
        const slug = fileSlug(a, b);
        expect(slug).toMatch(/^[a-z0-9]+(-[a-z0-9]+)*$/);
        expect(slug.length).toBeLessThanOrEqual(60);
      }),
      { numRuns: 200 },
    );
  });
});

describe("fit", () => {
  it("steps text size down by length, and truncates with an ellipsis", () => {
    expect(textSize("x".repeat(40))).toBe("lg");
    expect(textSize("x".repeat(41))).toBe("md");
    expect(textSize("x".repeat(90))).toBe("md");
    expect(textSize("x".repeat(91))).toBe("sm");
    expect(truncate("short", 10)).toBe("short");
    expect(truncate("abcdefghij", 5)).toBe("abcd\u2026");
  });
});

describe("imageText", () => {
  it("shrinks with length and only cuts text past the smallest size", () => {
    expect(imageText("Short square")).toEqual({
      size: 28,
      text: "Short square",
    });
    expect(imageText("x".repeat(60)).size).toBe(20);
    expect(imageText("x".repeat(125))).toEqual({
      size: 15,
      text: "x".repeat(125),
    });
    const cut = imageText("x".repeat(200));
    expect(cut.size).toBe(15);
    expect(Array.from(cut.text)).toHaveLength(125);
    expect(cut.text.endsWith("\u2026")).toBe(true);
    let last = Infinity;
    for (let n = 0; n <= 200; n += 5) {
      const { size } = imageText("x".repeat(n));
      expect(size).toBeLessThanOrEqual(last);
      last = size;
    }
  });
});

describe("squareFont", () => {
  it("is smaller for longer text, and for a longer longest word", () => {
    expect(squareFont("Rain")).toBe(SQUARE_FONT_MAX);
    expect(squareFont("x ".repeat(20).trim())).toBeGreaterThan(
      squareFont("x ".repeat(80).trim()),
    );
    expect(squareFont("Raffensperger sued")).toBeLessThan(
      squareFont("Rain sued today"),
    );
    // 150 characters of normal words land around 8 cqmin.
    const long = "word ".repeat(30).trim();
    expect(squareFont(long)).toBeGreaterThan(7);
    expect(squareFont(long)).toBeLessThan(10);
  });

  it("always fits by area and by the longest word, within the cap", () => {
    fc.assert(
      fc.property(
        fc.array(fc.string({ minLength: 1, maxLength: 18 }), {
          minLength: 1,
          maxLength: 40,
        }),
        (words) => {
          const text = words.join(" ");
          const f = squareFont(text);
          const chars = Array.from(text.trim()).length || 1;
          const longest = Math.max(
            1,
            ...text.split(/\s+/).map((w) => Array.from(w).length),
          );
          expect(f).toBeGreaterThan(0);
          expect(f).toBeLessThanOrEqual(SQUARE_FONT_MAX);
          // Area: chars x (0.55 f wide x 1.15 f tall) within the square, with wrap slack.
          expect(chars * 0.55 * f * 1.15 * f).toBeLessThanOrEqual(
            100 * 100 * 0.8 + 1,
          );
          // The longest word on one line.
          expect(longest * 0.58 * f).toBeLessThanOrEqual(100.5);
        },
      ),
      { numRuns: 200 },
    );
  });
});
