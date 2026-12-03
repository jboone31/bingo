/**
 * Board geometry. Positions run 0 to 24, left to right and top to bottom; the center
 * (row 2, column 2) is 12 and always holds the round-1 pick. Pure, client-safe.
 */
export const SIZE = 5;
export const CENTER = 12;

export const positionOf = (row: number, col: number): number =>
  row * SIZE + col;

export const cellOf = (position: number): { row: number; col: number } => ({
  row: Math.floor(position / SIZE),
  col: position % SIZE,
});

/** A layout (round to position) is valid: 25 rounds, 25 distinct positions, round 1 at the center. */
export function isValidLayout(layout: ReadonlyMap<number, number>): boolean {
  if (layout.size !== 25 || layout.get(1) !== CENTER) return false;
  const positions = new Set<number>();
  for (const [round, position] of layout) {
    if (!Number.isInteger(round) || round < 1 || round > 25) return false;
    if (!Number.isInteger(position) || position < 0 || position > 24)
      return false;
    positions.add(position);
  }
  return positions.size === 25;
}

/** Squares laid out as 5 rows of 5 cells; a cell with no square is null. */
export function boardGrid<T extends { position: number }>(
  squares: readonly T[],
): (T | null)[][] {
  const rows: (T | null)[][] = Array.from({ length: SIZE }, () =>
    Array.from({ length: SIZE }, () => null),
  );
  for (const square of squares) {
    if (square.position < 0 || square.position > 24) continue;
    const { row, col } = cellOf(square.position);
    rows[row][col] = square;
  }
  return rows;
}
