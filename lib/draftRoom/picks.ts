import { onClock } from "@/lib/draft/engine";
import { currentCell, groupGrid, myGroupOf, playerOnClock } from "./select";
import type { RoomGroup, RoomPick, RoomPlayer, RoomSnapshot } from "./types";

/**
 * The Picks tab shows one thing at a time, chosen from one dropdown: you (the default),
 * another player, or everyone in a group. Pure.
 *
 * Values: `me`, `g:<group number>` (everyone) and `p:<group number>:<user id>`.
 */
export const ME = "me";

export interface PickChoice {
  readonly value: string;
  readonly label: string;
}
export interface PickChoiceGroup {
  readonly label: string;
  readonly options: readonly PickChoice[];
}

export type PickTarget =
  | {
      readonly kind: "player";
      readonly group: RoomGroup;
      readonly player: RoomPlayer;
      readonly isYou: boolean;
    }
  | { readonly kind: "group"; readonly group: RoomGroup };

/** Your group first, then the others in number order. */
function groupsInOrder(state: RoomSnapshot): RoomGroup[] {
  const mine = myGroupOf(state);
  const others = state.groups
    .filter((g) => g !== mine)
    .sort((a, b) => a.number - b.number);
  return mine ? [mine, ...others] : others;
}

/**
 * The dropdown: "You" first (when you are in a group), then each group under its own
 * heading with "Everyone" and its players. You are listed once, as "You".
 */
export function pickChoices(
  state: RoomSnapshot,
  viewerId: string,
): (PickChoice | PickChoiceGroup)[] {
  const out: (PickChoice | PickChoiceGroup)[] = [];
  if (myGroupOf(state)) out.push({ value: ME, label: "You" });
  for (const group of groupsInOrder(state)) {
    out.push({
      label:
        group.number === state.myGroup
          ? `Group ${group.number} (yours)`
          : `Group ${group.number}`,
      options: [
        { value: `g:${group.number}`, label: "Everyone" },
        ...group.order
          .filter((p) => p.userId !== viewerId)
          .map((p) => ({
            value: `p:${group.number}:${p.userId}`,
            label: p.name,
          })),
      ],
    });
  }
  return out;
}

/** What to show before anything is chosen: you, else the first group. */
export function defaultChoice(state: RoomSnapshot): string {
  if (myGroupOf(state)) return ME;
  const first = groupsInOrder(state)[0];
  return first ? `g:${first.number}` : ME;
}

/** The chosen thing, or null when the value matches nothing (then use the default). */
export function resolveTarget(
  state: RoomSnapshot,
  viewerId: string,
  value: string,
): PickTarget | null {
  if (value === ME) {
    const group = myGroupOf(state);
    const player = group?.order.find((p) => p.userId === viewerId);
    return group && player
      ? { kind: "player", group, player, isYou: true }
      : null;
  }
  const [kind, number, ...rest] = value.split(":");
  const group = state.groups.find((g) => String(g.number) === number);
  if (!group) return null;
  if (kind === "g" && rest.length === 0) return { kind: "group", group };
  if (kind === "p") {
    const userId = rest.join(":");
    const player = group.order.find((p) => p.userId === userId);
    return player
      ? { kind: "player", group, player, isYou: player.userId === viewerId }
      : null;
  }
  return null;
}

export interface PlayerRounds {
  /** The player's picks, in round order. */
  readonly picks: readonly RoomPick[];
  /** The round the player is on the clock for, or null. */
  readonly clockRound: number | null;
}

/** One player's picks so far in a group, and whether they are on the clock. */
export function playerRounds(group: RoomGroup, userId: string): PlayerRounds {
  const picks = group.picks.filter((p) => p.userId === userId);
  const onClockNow = playerOnClock(group);
  const clockRound =
    onClockNow?.userId === userId
      ? onClock(group.nextPick, group.order.length).round
      : null;
  return { picks, clockRound };
}

export interface RoundCell {
  readonly player: RoomPlayer;
  readonly pick: RoomPick | null;
  readonly onClock: boolean;
}

/**
 * A group's draft round by round, for narrow screens: each round lists, in pick order
 * (the snake), the players who have picked and the one on the clock. Rounds nobody
 * has reached yet are left out.
 */
export function groupRounds(
  group: RoomGroup,
): { round: number; cells: RoundCell[] }[] {
  const grid = groupGrid(group);
  const current = currentCell(group);
  const size = group.order.length;
  const rounds: { round: number; cells: RoundCell[] }[] = [];
  grid.forEach((row, r) => {
    const positions = Array.from({ length: size }, (_, i) => i);
    if ((r + 1) % 2 === 0) positions.reverse();
    const cells: RoundCell[] = [];
    for (const c of positions) {
      const isCurrent =
        current !== null && current[0] === r && current[1] === c;
      if (row[c] === null && !isCurrent) continue;
      cells.push({ player: group.order[c], pick: row[c], onClock: isCurrent });
    }
    if (cells.length > 0) rounds.push({ round: r + 1, cells });
  });
  return rounds;
}
