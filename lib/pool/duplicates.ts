import type { ParsedRow } from "./importCsv";

/**
 * A CSV upload skips rows whose text is already in the pool or repeated earlier in the
 * file. Text is compared ignoring capitalization and extra spaces; submitter and
 * category are not compared, since the same square from two people is still one
 * square. Adding a square by hand is not checked. Pure.
 */
export function textKey(text: string): string {
  return text.replace(/\s+/g, " ").trim().toLowerCase();
}

export interface DedupeResult {
  /** Rows to add, in file order (the first of any repeated text). */
  readonly rows: ParsedRow[];
  /** How many rows were left out. */
  readonly skipped: number;
}

/** Drop rows already in the pool (`existingTexts`) or repeated within `rows`. */
export function dropDuplicates(
  rows: readonly ParsedRow[],
  existingTexts: Iterable<string>,
): DedupeResult {
  const seen = new Set<string>();
  for (const text of existingTexts) seen.add(textKey(text));
  const kept: ParsedRow[] = [];
  for (const row of rows) {
    const key = textKey(row.text);
    if (seen.has(key)) continue;
    seen.add(key);
    kept.push(row);
  }
  return { rows: kept, skipped: rows.length - kept.length };
}
