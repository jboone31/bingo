/** The big screen's view: every group, or one group's number. */
export type ScreenView = "all" | number;

/**
 * `?group=` to a view. A one-group league always shows that group. Anything unknown
 * falls back to all groups. Never throws.
 */
export function parseScreenGroup(
  raw: string | string[] | undefined | null,
  groups: readonly number[],
): ScreenView {
  if (groups.length === 1) return groups[0];
  const value = Array.isArray(raw) ? raw[0] : raw;
  if (typeof value !== "string" || !/^\d{1,2}$/.test(value)) return "all";
  const n = Number(value);
  return groups.includes(n) ? n : "all";
}
