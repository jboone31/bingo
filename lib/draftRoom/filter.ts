import { categoryKey, type PoolQuery } from "@/lib/pool/query";
import { splitSubmitters } from "@/lib/pool/submitters";

interface Filterable {
  readonly text: string;
  readonly submitter: string;
  readonly category: string;
}

/**
 * Case-insensitive comparison by code unit. Not `Intl.Collator`: the room renders on
 * the server too, and Node and browsers can order text differently (hydration).
 */
function compareText(a: string, b: string): number {
  const x = a.toLowerCase();
  const y = b.toLowerCase();
  return x < y ? -1 : x > y ? 1 : 0;
}

/**
 * The pool page's filter rules, in the browser: category matched ignoring case
 * (`none` is blank), submitter matched as a whole name ignoring case, text matched as a literal substring ignoring case (with `*`
 * removed, as the server's PostgREST pattern does), and a stable sort whose ties keep
 * the added order. Rows must be given in added order.
 */
export function filterPool<T extends Filterable>(
  rows: readonly T[],
  query: PoolQuery,
): T[] {
  const term = query.q.replace(/\*/g, "").toLowerCase();
  const out = rows.filter((row) => {
    if (query.category.kind === "none" && row.category !== "") return false;
    if (
      query.category.kind === "named" &&
      categoryKey(row.category) !== query.category.key
    ) {
      return false;
    }
    if (
      query.submitter !== "" &&
      !splitSubmitters(row.submitter).some(
        (name) => name.toLowerCase() === query.submitter,
      )
    ) {
      return false;
    }
    return term === "" || row.text.toLowerCase().includes(term);
  });
  if (query.sort === "added") return out;
  const key = query.sort;
  // Array.prototype.sort is stable, so equal keys keep the added order.
  return out.sort((a, b) => compareText(a[key], b[key]));
}

/** Category options with counts, ignoring case, labelled by the first spelling seen. */
export function poolCategories(
  rows: readonly Filterable[],
): { key: string; label: string; count: number }[] {
  const byKey = new Map<
    string,
    { key: string; label: string; count: number }
  >();
  for (const row of rows) {
    if (row.category === "") continue;
    const key = categoryKey(row.category);
    const entry = byKey.get(key);
    if (entry) entry.count += 1;
    else byKey.set(key, { key, label: row.category, count: 1 });
  }
  return [...byKey.values()].sort((a, b) => compareText(a.label, b.label));
}

/** Submitter options with counts, ignoring case, labelled by the first spelling seen. */
export function poolSubmitters(
  rows: readonly Filterable[],
): { key: string; label: string; count: number }[] {
  const byKey = new Map<
    string,
    { key: string; label: string; count: number }
  >();
  for (const row of rows) {
    for (const name of splitSubmitters(row.submitter)) {
      const key = name.toLowerCase();
      const entry = byKey.get(key);
      if (entry) entry.count += 1;
      else byKey.set(key, { key, label: name, count: 1 });
    }
  }
  return [...byKey.values()].sort((a, b) => compareText(a.label, b.label));
}
