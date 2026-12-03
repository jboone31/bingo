import fc from "fast-check";
import { describe, expect, it } from "vitest";
import { boardGrid, CENTER, cellOf, isValidLayout, positionOf } from "./layout";

/** A layout built the way the SQL does: round 1 at the center, the rest shuffled. */
const arbLayout = fc
  .shuffledSubarray(
    Array.from({ length: 25 }, (_, i) => i).filter((p) => p !== CENTER),
    { minLength: 24, maxLength: 24 },
  )
  .map((others) => {
    const map = new Map<number, number>([[1, CENTER]]);
    others.forEach((position, i) => map.set(i + 2, position));
    return map;
  });

describe("board layout", () => {
  it("positions and cells are inverses, and 12 is the center", () => {
    for (let p = 0; p < 25; p += 1) {
      const { row, col } = cellOf(p);
      expect(positionOf(row, col)).toBe(p);
    }
    expect(cellOf(CENTER)).toEqual({ row: 2, col: 2 });
  });

  it("every layout built like the database's is valid, and the grid places each square", () => {
    fc.assert(
      fc.property(arbLayout, (layout) => {
        expect(isValidLayout(layout)).toBe(true);
        const squares = [...layout].map(([round, position]) => ({
          round,
          position,
        }));
        const grid = boardGrid(squares);
        for (const s of squares) {
          const { row, col } = cellOf(s.position);
          expect(grid[row][col]).toEqual(s);
        }
        expect(grid[2][2]?.round).toBe(1);
        expect(grid.flat().every((cell) => cell !== null)).toBe(true);
      }),
      { numRuns: 200 },
    );
  });

  it("rejects layouts that break the rules", () => {
    const good = new Map(
      Array.from({ length: 25 }, (_, i) => [
        i + 1,
        i === 0 ? 12 : i <= 12 ? i - 1 : i,
      ]),
    );
    expect(isValidLayout(good)).toBe(true);
    const offCenter = new Map(good);
    offCenter.set(1, 0);
    expect(isValidLayout(offCenter)).toBe(false);
    const repeat = new Map(good);
    repeat.set(25, 0);
    expect(isValidLayout(repeat)).toBe(false);
    const short = new Map(good);
    short.delete(25);
    expect(isValidLayout(short)).toBe(false);
  });
});
