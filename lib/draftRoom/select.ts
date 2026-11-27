import { onClock } from "@/lib/draft/engine";
import type {
  RoomGroup,
  RoomPick,
  RoomPlayer,
  RoomSnapshot,
  RoomSquare,
} from "./types";

export type TurnState = "waiting" | "next" | "yours" | "finished" | "complete";

/** The player on the clock in a group, or null when it is finished. */
export function playerOnClock(group: RoomGroup): RoomPlayer | null {
  if (group.finished || group.order.length === 0) return null;
  if (group.nextPick > group.totalPicks) return null;
  return (
    group.order[onClock(group.nextPick, group.order.length).position - 1] ??
    null
  );
}

/** The player after the one on the clock, or null at the end. */
function playerUpNext(group: RoomGroup): RoomPlayer | null {
  const n = group.nextPick + 1;
  if (group.finished || n > group.totalPicks) return null;
  return group.order[onClock(n, group.order.length).position - 1] ?? null;
}

export const myGroupOf = (state: RoomSnapshot): RoomGroup | null =>
  state.groups.find((g) => g.number === state.myGroup) ?? null;

/** Where the viewer stands: their pick, up next, waiting, or done. */
export function turnState(state: RoomSnapshot, viewerId: string): TurnState {
  if (state.status === "in_progress") return "complete";
  const group = myGroupOf(state);
  if (!group || group.finished) return "finished";
  if (playerOnClock(group)?.userId === viewerId) return "yours";
  if (playerUpNext(group)?.userId === viewerId) return "next";
  return "waiting";
}

/** Squares still draftable in the viewer's group, in pool order. */
export function availablePool(state: RoomSnapshot): RoomSquare[] {
  const group = myGroupOf(state);
  const taken = new Set(group?.picks.map((p) => p.submissionId) ?? []);
  return state.pool.filter((s) => !taken.has(s.id));
}

export interface TakenBy {
  readonly group: number;
  readonly name: string;
  readonly mine: boolean;
}

/** Every group in which a square has been drafted, and by whom. */
export function whereTaken(
  state: RoomSnapshot,
  submissionId: string,
): TakenBy[] {
  const out: TakenBy[] = [];
  for (const g of state.groups) {
    const pick = g.picks.find((p) => p.submissionId === submissionId);
    if (pick) {
      out.push({
        group: g.number,
        name: g.order.find((o) => o.userId === pick.userId)?.name ?? "Player",
        mine: g.number === state.myGroup,
      });
    }
  }
  return out;
}

/** "Taken in your group by Sam · Group 2: Ada". */
export function describeTaken(taken: readonly TakenBy[]): string {
  return taken
    .map((t) =>
      t.mine
        ? `Taken in your group by ${t.name}`
        : `Group ${t.group}: ${t.name}`,
    )
    .join(" · ");
}

/** The viewer's own picks in pick order. */
export function myPicks(state: RoomSnapshot, viewerId: string): RoomPick[] {
  return (myGroupOf(state)?.picks ?? []).filter((p) => p.userId === viewerId);
}

/** 25 rows (rounds) by players in position order; null cells are not yet picked. */
export function groupGrid(group: RoomGroup): (RoomPick | null)[][] {
  const size = group.order.length;
  const rows: (RoomPick | null)[][] = Array.from({ length: 25 }, () =>
    Array.from({ length: size }, () => null),
  );
  for (const pick of group.picks) {
    const { round, position } = onClock(pick.pickNumber, size);
    if (round >= 1 && round <= 25) rows[round - 1][position - 1] = pick;
  }
  return rows;
}

/** The cell on the clock, as [round index, position index], or null. */
export function currentCell(group: RoomGroup): [number, number] | null {
  if (group.finished || group.nextPick > group.totalPicks) return null;
  const { round, position } = onClock(group.nextPick, group.order.length);
  return [round - 1, position - 1];
}

/** The newest pick in a group, or null. */
export function latestInGroup(
  state: RoomSnapshot,
  number: number,
): RoomPick | null {
  const g = state.groups.find((x) => x.number === number);
  return g && g.picks.length > 0 ? g.picks[g.picks.length - 1] : null;
}

/** "Ada picked "Rain" (auto)" for a pick. */
export function describePick(
  state: RoomSnapshot,
  group: RoomGroup,
  pick: RoomPick,
): string {
  const name =
    group.order.find((o) => o.userId === pick.userId)?.name ?? "Someone";
  const text =
    state.pool.find((s) => s.id === pick.submissionId)?.text ?? "a square";
  return `${name} picked \u201c${text}\u201d${pick.auto ? " (auto)" : ""}`;
}
