import { serializeCsv } from "@/lib/pool/csv";
import { cellOf } from "./layout";

/** The draft results CSV's columns, in order. */
export const RESULT_COLUMNS = [
  "status",
  "group",
  "round",
  "pick",
  "player",
  "square",
  "submitter",
  "category",
  "auto",
  "board_row",
  "board_column",
  "picked_at",
] as const;

export interface ResultsInput {
  readonly groups: readonly {
    readonly number: number;
    readonly members: readonly {
      readonly userId: string;
      readonly name: string;
    }[];
  }[];
  readonly picks: readonly {
    readonly group: number;
    readonly pickNumber: number;
    readonly round: number;
    readonly userId: string;
    readonly submissionId: string;
    readonly auto: boolean;
    /** ISO UTC. */
    readonly madeAt: string;
  }[];
  /** Board position (0 to 24) by `${userId}:${round}`. */
  readonly positions: ReadonlyMap<string, number>;
  /** The whole pool in the order it was added. */
  readonly pool: readonly {
    readonly id: string;
    readonly text: string;
    readonly submitter: string;
    readonly category: string;
  }[];
}

export const positionKey = (userId: string, round: number) =>
  `${userId}:${round}`;

/**
 * One row per pick (by group, then pick), then one per square drafted in no group (in
 * pool order, pick columns empty). Cells are plain strings; see {@link safeCell}.
 */
export function resultRows(input: ResultsInput): string[][] {
  const names = new Map<string, string>();
  for (const g of input.groups)
    for (const m of g.members) names.set(m.userId, m.name);
  const squares = new Map(input.pool.map((s) => [s.id, s]));
  const drafted = new Set<string>();

  const picks = [...input.picks].sort(
    (a, b) => a.group - b.group || a.pickNumber - b.pickNumber,
  );
  const rows: string[][] = picks.map((p) => {
    drafted.add(p.submissionId);
    const square = squares.get(p.submissionId);
    const position = input.positions.get(positionKey(p.userId, p.round));
    const cell = position === undefined ? null : cellOf(position);
    return [
      "drafted",
      String(p.group),
      String(p.round),
      String(p.pickNumber),
      names.get(p.userId) ?? "Player",
      square?.text ?? "",
      square?.submitter ?? "",
      square?.category ?? "",
      p.auto ? "yes" : "no",
      cell ? String(cell.row + 1) : "",
      cell ? String(cell.col + 1) : "",
      p.madeAt,
    ];
  });
  for (const s of input.pool) {
    if (drafted.has(s.id)) continue;
    rows.push([
      "undrafted",
      "",
      "",
      "",
      "",
      s.text,
      s.submitter,
      s.category,
      "",
      "",
      "",
      "",
    ]);
  }
  return rows;
}

/** A cell a spreadsheet would read as a formula gets a leading apostrophe. */
export function safeCell(value: string): string {
  return /^[=+\-@]/.test(value) ? `'${value}` : value;
}

/** The whole CSV: header plus rows, every cell made safe. */
export function resultsCsv(input: ResultsInput): string {
  return serializeCsv([
    [...RESULT_COLUMNS],
    ...resultRows(input).map((row) => row.map(safeCell)),
  ]);
}

/** A file-name piece: lowercase letters, digits and dashes, at most 60 characters. */
export function fileSlug(...parts: string[]): string {
  const slug = parts
    .join(" ")
    .normalize("NFKD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 60)
    .replace(/-+$/g, "");
  return slug === "" ? "board" : slug;
}
