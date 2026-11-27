import type { LeagueEvent } from "@/lib/events/types";
import type { RoomGroup, RoomSnapshot } from "./types";

const int = (value: unknown): number | null =>
  typeof value === "number" && Number.isInteger(value) ? value : null;

function applyPick(
  state: RoomSnapshot,
  p: LeagueEvent["payload"],
): RoomSnapshot {
  const groupNo = int(p.group);
  const pickNumber = int(p.pickNumber);
  const round = int(p.round);
  const userId = typeof p.userId === "string" ? p.userId : null;
  const submissionId =
    typeof p.submissionId === "string" ? p.submissionId : null;
  if (
    groupNo === null ||
    pickNumber === null ||
    round === null ||
    !userId ||
    !submissionId
  ) {
    return state;
  }
  const index = state.groups.findIndex((g) => g.number === groupNo);
  if (index === -1) return state;
  const group = state.groups[index];
  if (group.picks.some((pick) => pick.pickNumber === pickNumber)) return state;

  const next =
    p.next !== null && typeof p.next === "object"
      ? (p.next as Record<string, unknown>)
      : null;
  const nextPick = next
    ? (int(next.pickNumber) ?? pickNumber + 1)
    : pickNumber + 1;
  const updated: RoomGroup = {
    ...group,
    picks: [
      ...group.picks,
      { pickNumber, round, userId, submissionId, auto: p.auto === true },
    ].sort((a, b) => a.pickNumber - b.pickNumber),
    nextPick: Math.max(group.nextPick, nextPick),
    deadline:
      next && typeof next.deadline === "string"
        ? new Date(next.deadline).toISOString()
        : null,
    finished: next === null ? true : group.finished,
  };
  const groups = [...state.groups];
  groups[index] = updated;
  const queue =
    state.myGroup === groupNo
      ? state.queue.filter((id) => id !== submissionId)
      : state.queue;
  return { ...state, groups, queue };
}

/**
 * Apply league events to the room, in seq order, each once. Events at or below the
 * state's `lastSeq` are already reflected and change nothing. Pure.
 */
export function applyEvents(
  state: RoomSnapshot,
  events: readonly LeagueEvent[],
): RoomSnapshot {
  let next = state;
  const ordered = [...events].sort((a, b) => a.seq - b.seq);
  for (const event of ordered) {
    if (event.seq <= next.lastSeq) continue;
    if (event.type === "pick_made") {
      next = applyPick(next, event.payload);
    } else if (event.type === "group_finished") {
      const groupNo = int(event.payload.group);
      next = {
        ...next,
        groups: next.groups.map((g) =>
          g.number === groupNo ? { ...g, finished: true, deadline: null } : g,
        ),
      };
    } else if (event.type === "draft_completed") {
      next = { ...next, status: "in_progress" };
    }
    next = { ...next, lastSeq: event.seq };
  }
  return next;
}
