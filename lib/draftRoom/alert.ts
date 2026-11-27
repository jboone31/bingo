import type { TurnState } from "./select";

/** The last stretch of your turn, when the timer turns urgent. */
export const URGENT_MS = 10_000;

/** `m:ss` for milliseconds left (never negative). */
export function formatClock(ms: number): string {
  const total = Math.max(0, Math.ceil(ms / 1000));
  return `${Math.floor(total / 60)}:${String(total % 60).padStart(2, "0")}`;
}

/** The tab title: "Your pick, 0:42" on your turn, otherwise the page's own title. */
export function titleFor(
  turn: TurnState,
  msLeft: number | null,
  base: string,
): string {
  if (turn !== "yours") return base;
  return msLeft === null ? "Your pick" : `Your pick, ${formatClock(msLeft)}`;
}

/** Whether the timer should show as urgent. */
export const isUrgent = (turn: TurnState, msLeft: number | null): boolean =>
  turn === "yours" && msLeft !== null && msLeft <= URGENT_MS;
