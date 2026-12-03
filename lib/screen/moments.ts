import type { LeagueEvent } from "@/lib/events/types";

/** How long a pick card stays on the big screen. */
export const MOMENT_MS = 5000;
/** Most cards waiting; older ones are skipped (they are still in the feed). */
export const MAX_WAITING = 3;

export interface Moment {
  readonly seq: number;
  readonly group: number | null;
  readonly name: string;
  readonly text: string;
  readonly auto: boolean;
}

export interface MomentState {
  /** Shown now, until `until` (ms), or null. */
  readonly showing: { readonly moment: Moment; readonly until: number } | null;
  /** Waiting, oldest first. */
  readonly waiting: readonly Moment[];
  /** The highest seq ever taken in, so a repeat or catch-up never shows twice. */
  readonly seen: number;
  /** Picks skipped to keep up (for tests and the record). */
  readonly skipped: number;
}

export const emptyMoments = (seen = 0): MomentState => ({
  showing: null,
  waiting: [],
  seen,
  skipped: 0,
});

function toMoment(e: LeagueEvent): Moment {
  const p = e.payload;
  return {
    seq: e.seq,
    group: typeof p.group === "number" ? p.group : null,
    name: typeof p.name === "string" && p.name !== "" ? p.name : "Someone",
    text: typeof p.text === "string" && p.text !== "" ? p.text : "a square",
    auto: p.auto === true,
  };
}

/** Take in new pick events (any order, repeats ignored). Keeps the newest few waiting. */
export function pushMoments(
  state: MomentState,
  events: readonly LeagueEvent[],
): MomentState {
  const bySeq = new Map<number, LeagueEvent>();
  for (const e of events) {
    if (e.type === "pick_made" && e.seq > state.seen) bySeq.set(e.seq, e);
  }
  const fresh = [...bySeq.values()].sort((a, b) => a.seq - b.seq);
  if (fresh.length === 0) return state;
  const all = [...state.waiting, ...fresh.map(toMoment)];
  const dropped = Math.max(0, all.length - MAX_WAITING);
  return {
    ...state,
    waiting: all.slice(dropped),
    seen: fresh[fresh.length - 1].seq,
    skipped: state.skipped + dropped,
  };
}

/** Advance to `now`: end a finished card and show the next one waiting. */
export function tickMoments(state: MomentState, now: number): MomentState {
  if (state.showing && state.showing.until > now) return state;
  const [next, ...rest] = state.waiting;
  if (!next) return state.showing ? { ...state, showing: null } : state;
  return {
    ...state,
    showing: { moment: next, until: now + MOMENT_MS },
    waiting: rest,
  };
}
