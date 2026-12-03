"use client";
import { useCallback, useMemo, useState } from "react";
import { useLeagueEvents } from "@/components/realtime/useLeagueEvents";
import type { Connection } from "@/lib/events/feed";
import type { LeagueEvent } from "@/lib/events/types";
import { applyEvents } from "@/lib/draftRoom/reduce";
import type { RoomSnapshot } from "@/lib/draftRoom/types";

export interface Room {
  readonly state: RoomSnapshot;
  readonly connection: Connection;
  /** League events received since the snapshot, ascending (the feed shows them). */
  readonly events: readonly LeagueEvent[];
  /** Read events missed so far now (after a nudge), without waiting for Realtime. */
  readonly recheck: () => void;
  /** Read a fresh snapshot (after a refused pick); newer events still apply on top. */
  readonly resync: () => Promise<void>;
  /** Replace the viewer's queue order (after a local reorder, add or remove). */
  readonly setQueue: (order: readonly string[]) => void;
}

/**
 * The room's state: a server snapshot plus every league event after it. The event
 * feed starts at the snapshot's `lastSeq` and catches up after reconnects and gaps,
 * so the page never reloads. The state is derived (`applyEvents` skips events the
 * snapshot already reflects), so applying events needs no effect.
 */
export function useRoom(leagueId: string, initial: RoomSnapshot): Room {
  const [base, setBase] = useState(initial);
  const feed = useLeagueEvents(leagueId, [], initial.lastSeq);
  const { events, connection } = feed;
  const feedRecheck = feed.recheck;
  const recheck = useCallback(() => feedRecheck?.(), [feedRecheck]);
  const state = useMemo(() => applyEvents(base, events), [base, events]);

  const resync = useCallback(async () => {
    try {
      const res = await fetch(`/api/leagues/${leagueId}/draft/state`, {
        cache: "no-store",
      });
      if (!res.ok) return;
      const body = (await res.json()) as { snapshot?: RoomSnapshot };
      if (body.snapshot) setBase(body.snapshot);
    } catch {
      // Keep the current state; the feed's catch-up continues.
    }
  }, [leagueId]);

  const setQueue = useCallback((order: readonly string[]) => {
    setBase((current) => ({ ...current, queue: [...order] }));
  }, []);

  return { state, connection, events, recheck, resync, setQueue };
}
