/**
 * A square can have several submitters, written in one field and separated by a
 * semicolon: `Sam; Alex`. Pure and client-safe.
 *
 * The stored text is always normalized (`normalizeSubmitters`): names trimmed, inner
 * whitespace collapsed, empty and repeated names dropped, joined with `; `. The
 * database derives `submitter_keys` (lower case names) from it, which is what the
 * submitter filter matches, one whole name at a time.
 */
export const SUBMITTER_DELIMITER = ";";
const JOINER = "; ";

/** Trim, collapse whitespace, lowercase: the form a name is compared in. */
export function submitterKey(name: string): string {
  return name.replace(/\s+/g, " ").trim().toLowerCase();
}

/** The names in a submitter field: trimmed, no empties, no repeats (first spelling wins). */
export function splitSubmitters(value: string): string[] {
  const seen = new Set<string>();
  const names: string[] = [];
  for (const part of value.split(SUBMITTER_DELIMITER)) {
    const name = part.replace(/\s+/g, " ").trim();
    if (name === "") continue;
    const key = name.toLowerCase();
    if (seen.has(key)) continue;
    seen.add(key);
    names.push(name);
  }
  return names;
}

/** The stored form: `Sam; Alex`. An input with no names gives an empty string. */
export function normalizeSubmitters(value: string): string {
  return splitSubmitters(value).join(JOINER);
}

/** Lower-case keys for a stored submitter, as the database's `submitter_keys`. */
export function submitterKeys(value: string): string[] {
  return splitSubmitters(value).map((name) => name.toLowerCase());
}

/** How a submitter reads on screen: `Sam, Alex`. */
export function formatSubmitters(value: string): string {
  return splitSubmitters(value).join(", ");
}
