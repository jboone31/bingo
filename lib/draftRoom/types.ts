import type { LeagueStatus } from "@/lib/leagues/types";

/** Everything the draft room shows, as of event `lastSeq`. Pure data, client-safe. */
export interface RoomPick {
  readonly pickNumber: number;
  readonly round: number;
  readonly userId: string;
  readonly submissionId: string;
  readonly auto: boolean;
}

export interface RoomPlayer {
  readonly userId: string;
  readonly name: string;
}

export interface RoomGroup {
  readonly number: number;
  /** Players in draft position order (position 1 first). */
  readonly order: readonly RoomPlayer[];
  /** The next pick number, 1-based. */
  readonly nextPick: number;
  readonly totalPicks: number;
  /** ISO, or null once finished. */
  readonly deadline: string | null;
  readonly finished: boolean;
  /** Ascending by pick number. */
  readonly picks: readonly RoomPick[];
}

export interface RoomSquare {
  readonly id: string;
  readonly text: string;
  readonly submitter: string;
  readonly category: string;
}

export interface RoomSnapshot {
  readonly lastSeq: number;
  readonly status: LeagueStatus;
  readonly pickSeconds: number;
  /** The viewer's group number, or null before the start. */
  readonly myGroup: number | null;
  readonly groups: readonly RoomGroup[];
  /** The whole pool, in the order it was added. */
  readonly pool: readonly RoomSquare[];
  /** The viewer's queue (submission ids), in order. */
  readonly queue: readonly string[];
}
